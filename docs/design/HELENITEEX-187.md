# Install from a step

A step in Next steps that asks you to install a plugin gets an **Install** button once the plugin is out, and ticks itself off when the plugin is on. **To approve it, move its ticket to Up next.**

## Why

Finished plugins are not reaching you. Of the 110 closed tickets that left you a step, 27 ask you to install, update or turn on a plugin from Helenite's catalog. For 26 of them, the plugin is not installed here today.

The step comes too early to act on: most say "once the next release is out". You have to remember it, check whether the release came, open Community plugins and search for the name.

## What changes

- Before the plugin is published, its step says **Not released yet**.
- Once it is out, the step has **Install**. It opens Community plugins on that plugin, where you install it as you do today.
- When the plugin is installed and on, the step moves to **Ticked off** by itself. Untick it and it stays in To do.
- Every other step looks and works as it does now.

```mockup
title: Next steps in a tab
width: 760
height: 370
<style>
.ns{padding:var(--size-4-3)}.top{margin-bottom:var(--size-4-3)}
.step{display:flex;align-items:flex-start;gap:var(--size-4-2);padding:var(--size-4-1) 0}
.step .hel-check-list{flex:1;min-width:0;overflow-wrap:anywhere}.step>button{flex:none}
</style><div class="ns"><div class="top"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">To do 4</button><button class="hel-segment" aria-pressed="false">Ticked off</button></div></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Today</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="BOOKS-21 A list of what to read next"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Once the next release is out, install Reading list from the plugin browser and turn it on.</span><span class="hel-check-detail">BOOKS-21 A list of what to read next</span><span class="hel-check-detail">Not released yet</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open BOOKS-21" title="Open BOOKS-21"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="RECIPES-14 Plan the week from saved recipes"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Open Recipes and click Allow when it asks to read your Meals folder.</span><span class="hel-check-detail">RECIPES-14 Plan the week from saved recipes</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open RECIPES-14" title="Open RECIPES-14"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Yesterday</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="KITCHEN-9 A timer in the status bar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install Timer from the plugin browser, then turn it on in Settings.</span><span class="hel-check-detail">KITCHEN-9 A timer in the status bar</span></span></label></div><button class="hel-button" title="Opens Community plugins on Timer">Install</button><button class="hel-button clickable-icon is-icon" aria-label="Open KITCHEN-9" title="Open KITCHEN-9"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="BOOKS-18 Count the words in a chapter"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install Word count from Community plugins and turn it on.</span><span class="hel-check-detail">BOOKS-18 Count the words in a chapter</span><span class="hel-check-detail">Installed, but off: turn it on in Settings</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open BOOKS-18" title="Open BOOKS-18"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div></div>
```

Look at Timer: it is out, so it has the button. Reading list is not out yet, and Word count only needs turning on.

```mockup
title: Next steps in a side panel
width: 380
height: 450
<style>
.ns{padding:var(--size-4-3)}.top{margin-bottom:var(--size-4-3)}
.step{display:flex;align-items:flex-start;gap:var(--size-4-2);padding:var(--size-4-1) 0}
.step .hel-check-list{flex:1;min-width:0;overflow-wrap:anywhere}.step>button{flex:none}
</style><div class="ns"><div class="top"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">To do 4</button><button class="hel-segment" aria-pressed="false">Ticked off</button></div></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Today</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="BOOKS-21 A list of what to read next"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Once the next release is out, install Reading list from the plugin browser and turn it on.</span><span class="hel-check-detail">BOOKS-21 A list of what to read next</span><span class="hel-check-detail">Not released yet</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open BOOKS-21" title="Open BOOKS-21"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="RECIPES-14 Plan the week from saved recipes"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Open Recipes and click Allow when it asks to read your Meals folder.</span><span class="hel-check-detail">RECIPES-14 Plan the week from saved recipes</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open RECIPES-14" title="Open RECIPES-14"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="hel-heading is-level-3"><h3 class="hel-heading-title">Yesterday</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="KITCHEN-9 A timer in the status bar"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install Timer from the plugin browser, then turn it on in Settings.</span><span class="hel-check-detail">KITCHEN-9 A timer in the status bar</span></span></label></div><button class="hel-button" title="Opens Community plugins on Timer">Install</button><button class="hel-button clickable-icon is-icon" aria-label="Open KITCHEN-9" title="Open KITCHEN-9"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div><div class="next-steps-step step"><div class="hel-check-list" role="group" aria-label="BOOKS-18 Count the words in a chapter"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Install Word count from Community plugins and turn it on.</span><span class="hel-check-detail">BOOKS-18 Count the words in a chapter</span><span class="hel-check-detail">Installed, but off: turn it on in Settings</span></span></label></div><button class="hel-button clickable-icon is-icon" aria-label="Open BOOKS-18" title="Open BOOKS-18"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | In Next steps, before the arrow that opens the ticket | On the closed ticket, which you would have to find again when the release is out |
| Icon or text | The word **Install**, as in Community plugins and the Hub | A `download` icon, which reads as "save a file" |
| What the button does | Opens Community plugins on the item | Installing at once, which would skip the warning about full access |
| Which plugin | The step says install, add or turn on, and right after it names one plugin of the catalog, with its capitals | Any mention: "it keeps changes from then on" is not the plugin Changes |
| Ticks itself | Only when the plugin was installed after the ticket closed, and is on | Any installed plugin, which would tick "update it" steps too early |
| No connection, or an older Helenite | The step as it is today | An error |
| Empty | "Nothing left to do from finished tickets.", as today | |

## Where it is built

In this repository, `catalog/plugins/next-steps`. What it needs, checked in the code:

- `openListing('plugin', id)` on the `core-plugin-browser` plugin opens the window on one item (`plugins/core-plugin-browser/src/main.ts` in the helenite repository). Helenite's app host calls it through `getPlugin`. It is internal, so the plugin checks that it is there.
- The Community Hub's `index.json` lists every published plugin with its name. Community plugins reads the same file (`src/registry.ts` there).
- Each installed plugin has a `.helenite-install.json` with `installedAt` (`src/extras.ts` there).
- A name that is not in the list cannot be told from an ordinary word, so **Not released yet** shows only when the step itself says "install" and "release", and no listed plugin is named.

## Not in the first version

An Install button for several steps at once, a button on steps that ask for an update (see "Updates for Helenite's plugins"), and steps about apps and themes.
