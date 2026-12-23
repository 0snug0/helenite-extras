# Next steps

One list of what finished tickets left for you to do, ticked off as you go. **To approve it, move its ticket to Up next.**

## Why

A closed ticket now says what you do next, such as "install the plugin and turn it on" (HELENITE-669). You only see that line by opening the closed ticket. On 22 December, 27 tickets closed with such a line in under eight hours, and 19 of them had something for you to do. HELENITEEX-94, 95 and 96 each ended with a plugin to install. Nothing lists these, so work that is finished can sit unused.

## What changes

- A **Next steps** view, opened from the rail or the command palette, in a tab or a side panel.
- Each step is written out in full, with its ticket under it. The arrow opens the ticket.
- Tick a step and it moves to **Ticked off**. Untick it there to bring it back.
- Tickets that end with "Nothing for you to do" never show.

```mockup
title: Next steps in a tab
width: 760
height: 410
<style>
.ns{padding:var(--size-4-3) var(--size-4-4)}
.top{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-3)}
.step{display:flex;align-items:flex-start;gap:var(--size-4-2);padding:var(--size-4-1) 0}
.step .hel-check-list{flex:1;min-width:0}
</style><div class="ns"><div class="top"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">To do 5</button><button class="hel-segment" aria-pressed="false">Ticked off</button></div></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Today</h3><span class="hel-heading-extra">3</span><div class="hel-heading-actions"></div></div><div class="step"><div class="hel-check-list" role="group" aria-label="RECIPES-14 Plan the week from saved recipes"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Open Recipes and click Allow when it asks to read your Meals folder.</span><span class="hel-check-detail">RECIPES-14 Plan the week from saved recipes</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open RECIPES-14" title="Open RECIPES-14"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="KITCHEN-9 A timer in the status bar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install the Timer plugin from the plugin browser once the release is out, then turn it on in Settings.</span><span class="hel-check-detail">KITCHEN-9 A timer in the status bar</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open KITCHEN-9" title="Open KITCHEN-9"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-31 Short videos for the garden site"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Watch the two new videos with the sound on.</span><span class="hel-check-detail">GARDEN-31 Short videos for the garden site</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-31" title="Open GARDEN-31"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Yesterday</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-28 Show rain on the planting calendar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Add your weather key under Services, then reload the app.</span><span class="hel-check-detail">GARDEN-28 Show rain on the planting calendar</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-28" title="Open GARDEN-28"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-27 Draw a logo"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pick which of the three logos to keep; the others are in the logos folder.</span><span class="hel-check-detail">GARDEN-27 Draw a logo</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-27" title="Open GARDEN-27"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div></div>
```

Look at the steps: they wrap instead of being cut, because the sentence is what you need.

```mockup
title: Next steps in a side panel
width: 380
height: 500
<style>
.ns{padding:var(--size-4-3) var(--size-4-4)}
.top{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-3)}
.step{display:flex;align-items:flex-start;gap:var(--size-4-2);padding:var(--size-4-1) 0}
.step .hel-check-list{flex:1;min-width:0}
</style><div class="ns"><div class="top"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">To do 5</button><button class="hel-segment" aria-pressed="false">Ticked off</button></div></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Today</h3><span class="hel-heading-extra">3</span><div class="hel-heading-actions"></div></div><div class="step"><div class="hel-check-list" role="group" aria-label="RECIPES-14 Plan the week from saved recipes"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Open Recipes and click Allow when it asks to read your Meals folder.</span><span class="hel-check-detail">RECIPES-14 Plan the week from saved recipes</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open RECIPES-14" title="Open RECIPES-14"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="KITCHEN-9 A timer in the status bar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install the Timer plugin from the plugin browser once the release is out, then turn it on in Settings.</span><span class="hel-check-detail">KITCHEN-9 A timer in the status bar</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open KITCHEN-9" title="Open KITCHEN-9"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-31 Short videos for the garden site"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Watch the two new videos with the sound on.</span><span class="hel-check-detail">GARDEN-31 Short videos for the garden site</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-31" title="Open GARDEN-31"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Yesterday</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-28 Show rain on the planting calendar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Add your weather key under Services, then reload the app.</span><span class="hel-check-detail">GARDEN-28 Show rain on the planting calendar</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-28" title="Open GARDEN-28"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="step"><div class="hel-check-list" role="group" aria-label="GARDEN-27 Draw a logo"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pick which of the three logos to keep; the others are in the logos folder.</span><span class="hel-check-detail">GARDEN-27 Draw a logo</span></span></label></div><button class="hel-button clickable-icon is-icon " aria-label="Open GARDEN-27" title="Open GARDEN-27"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Its own view, with a rail icon | Rows in the Inbox. That is for agents that are stuck, and 19 steps in one day would bury them |
| Rail icon | `list-checks`, with a quiet count of open steps | A red count: nothing is waiting on you |
| Row | A checkbox, the step, then its ticket. Opening the ticket is an icon | The ticket's title first |
| Order | Newest day first | By project |
| How far back | Tickets closed in the last 14 days when you first turn it on. After that a step stays until you tick it | Every closed ticket |
| Empty | "Nothing left to do from finished tickets." | An empty pane |

## Where it is built

A plugin in this repository, `catalog/plugins/next-steps`. Checked in the code of the helenite repository:

- A ticket keeps its step in `next`, and "Nothing for you to do" is stored as no step (`plugins/core-work-queue/src/next-step.ts`).
- The queue plugin holds the board's tickets in `snapshot.tickets`, triggers `work-queue:changed` on the workspace, and has `openTicket(id)` (`plugins/core-work-queue/src/main.ts`). These are internal, not a documented API. Feedback inbox already calls `openTicket` the same guarded way.
- `ui.checkList`, `ui.sectionHeading` and `ui.segmented` draw the view.

What you ticked is kept in the plugin's own data, by ticket and closing time. A ticket that is reopened and closed again shows its new step. Tickets are never changed.

## Not in the first version

Noticing by itself that a step is done, reminders, steps you add yourself, and one list across projects whose tickets this board does not show.
