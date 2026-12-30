# HELENITEEX-216: Docs for Backlog autopilot and "To approve"

The docs site learns the new Work queue: two groups in Backlog, approving there, and Backlog autopilot. **Please approve where each part goes and how the main section reads.**

## Why

[HELENITE-916](https://github.com/0snug0/helenite/pull/954) is merged. The queue pages still say Backlog tickets are never moved by the queue, and that everything that needs you is in the Inbox.

## The new section on the Work Queue page

```mockup
title: ship/queue, normal width
width: 760
<style>
.pg{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);color:var(--text-normal);font-size:var(--font-ui-medium)}
.pg h2,.pg h3,.pg p,.pg ul{margin:0}.pg table{border-collapse:collapse;width:100%}
.pg th,.pg td{border-bottom:var(--border-width) solid var(--background-modifier-border);padding:var(--size-4-1) var(--size-4-2);text-align:start;vertical-align:top}
</style>
<div class="pg">
<h2>Backlog autopilot</h2>
<p>Autopilot fills <strong>Up next</strong> from <strong>Backlog</strong>, so the queue does not run dry. It is off by default and set per project.</p>
<p>Turn it on with the plane button in the <strong>Backlog</strong> heading, or in <strong>Settings</strong>, <strong>Work queue</strong>, <strong>Backlog autopilot</strong>. Every 10 minutes it moves at most one ready ticket, across all projects. It never starts a ticket, approves a design or moves a ticket out of Up next.</p>
<p>A card it moved has a small plane, and its activity says why. While it is on, the <strong>Up next</strong> count shows the cards against <strong>Room in Up next</strong>, such as <code>2 / 5</code>.</p>
<h3>What the line under Backlog says</h3>
<table>
<tr><th>Line</th><th>What it means</th></tr>
<tr><td><strong>Next:</strong> an id, and the minutes</td><td>This ticket moves at the next look.</td></tr>
<tr><td><strong>Up next is full</strong></td><td>Up next holds as many cards as <strong>Room in Up next</strong> (default 5). An initiative counts as one.</td></tr>
<tr><td><strong>Weekly use …, over …</strong></td><td>Weekly use is more than 1.1 times the share of the week that has passed. It says until when. The session window does not count.</td></tr>
<tr><td><strong>Weekly use is not known</strong></td><td>It waits for a reading.</td></tr>
<tr><td><strong>Waits for the queue to start</strong></td><td>The queue is paused or stopped.</td></tr>
<tr><td><strong>Nothing ready</strong></td><td>No ticket it may take. The line counts those to approve.</td></tr>
</table>
<h3>What it passes over</h3>
<ul>
<li>Tickets that wait for your approval, are blocked, are <code>P5</code> or are marked <strong>Maybe no longer needed</strong>.</li>
<li>Tickets you moved to Backlog. <strong>Let autopilot take it</strong> in the card's menu undoes that.</li>
</ul>
</div>
```

```mockup
title: ship/queue, narrow (phone)
width: 360
<style>
.pg{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-medium)}
.pg h2,.pg h3,.pg p{margin:0}.pg table{border-collapse:collapse;width:100%}
.pg th,.pg td{border-bottom:var(--border-width) solid var(--background-modifier-border);padding:var(--size-4-1);text-align:start;vertical-align:top}
</style>
<div class="pg">
<h2>Backlog autopilot</h2>
<p>Autopilot fills <strong>Up next</strong> from <strong>Backlog</strong>, so the queue does not run dry. It is off by default and set per project.</p>
<h3>What the line under Backlog says</h3>
<table>
<tr><th>Line</th><th>What it means</th></tr>
<tr><td><strong>Up next is full</strong></td><td>Up next holds as many cards as <strong>Room in Up next</strong>.</td></tr>
<tr><td><strong>Weekly use is not known</strong></td><td>It waits for a reading.</td></tr>
<tr><td><strong>Nothing ready</strong></td><td>No ticket it may take.</td></tr>
</table>
</div>
```

The first drawing has the whole section, in the words the build will use. The phone one is cut short to show that the two-column table still fits.

## What goes on each page

| Page | Change |
| --- | --- |
| `ship/queue` | **Read the board**: the Backlog row no longer says the queue only takes blockers. Add the **Ready** and **To approve** groups (board and list), and that Backlog approvals stay out of the Inbox. New section **Backlog autopilot** after **Move a ticket**. **Arrange the board**: the **Approval** grouping, Backlog's default. Fix the limit about dragging in a grouped lane (**Priority** and **Approval** still reorder). |
| `ship/queue-settings` | Rows **Backlog autopilot** (Off) and **Room in Up next** (5; 1 to 6, 8, 10, 15 or 20). The plane sets this project only; the Settings row follows the usual all-projects rule. |
| `ship/queue-tickets` | **Decide what runs first**: moving a ticket to Up next yourself approves its design. Autopilot's moves approve nothing; link to its section. |
| `ship/queue-review` | **Approve a design** gains Backlog: the check on the card, **Approve the design** in the menu, **Approve** or **Change it** on the ticket. It stays in Backlog as Ready. In Up next it stays in place, marked **Needs you**, "Waits for your approval". A design changed after approval waits again. |
| `ship/queue-initiatives` | Approving an initiative in Backlog readies its tasks. An initiative counts as one card of room. |
| `start/changelog` | One **Plan.** line under 30 December 2026. |

## Decisions (my calls)

- **Placement:** one section on the Work Queue page holds the autopilot rules; the other pages link to it. A page of its own would be thin and split the board.
- **Icon or text:** words ("the plane button"), as the other queue pages name controls.
- **One line or several:** the reasons it holds are a table, one line each, headed by what you see on the board.
- **When empty:** documented as the **Nothing ready** line. In the list, Backlog stays when empty so the switch is reachable.
- **Also documented, from the app code:** under **All projects** there is no switch and no `2 / 5`; a model's own weekly limit can also hold a ticket.

## Not doing

- No new screenshot. `queue-board.png` shows an empty Backlog without the plane; its caption stays true.

## How to check

- Every label matches the app's strings in the pull request.
- `pnpm test` and `pnpm check:size` pass; new links and anchors resolve.

No `ui.*` parts are used or missing: these are docs pages.
