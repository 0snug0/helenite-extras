# Room for the bookmarks icon at the top right

The tab strip in the top-right corner gets wider padding while the bookmarks icon is there. Approve the look and the one rule.

## Why

When panes are too short for the bookmark bar, Helenite shows a bookmark icon left of the two pane buttons (HELENITE-785). The strip only leaves room for two buttons (72 px), so tabs and the new-tab button run under the third.

## What you see

```mockup
title: Normal width: three buttons, nothing under them
width: 760
height: 130
<style>
.demo { display: block; height: 120px; }
.demo .workspace-tabs { height: 100%; }
.demo .page { padding: var(--size-4-4); color: var(--text-muted); font-size: var(--font-ui-small); }
/* New in this ticket */
.workspace-tabs.mod-bookmarks-space > .workspace-tab-header-container { padding-right: calc(72px + var(--size-4-8)); }
</style>
<div class="workspace demo">
  <div class="workspace-split mod-root">
    <div class="workspace-tabs mod-top-right-space mod-bookmarks-space">
      <div class="workspace-tab-header-container">
        <div class="workspace-tab-header-container-inner"><div class="workspace-tab-header"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Home</div></div></div><div class="workspace-tab-header"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Work queue</div></div></div><div class="workspace-tab-header is-active"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Meeting notes</div></div></div></div>
        <div class="workspace-tab-header-new-tab"><div class="clickable-icon" aria-label="New tab"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg></div></div>
        <div class="workspace-tab-header-spacer"></div>
      </div>
      <div class="page">A short pane: the bookmark bar is hidden.</div>
    </div>
  </div>
  <div class="workspace-corner-toggle sidebar-toggle-button mod-right">
    <div class="clickable-icon mod-bookmarks" aria-label="Bookmarks"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg></div>
    <div class="clickable-icon mod-bottom is-active" aria-label="Toggle Harness pane"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15h18"/></svg></div>
    <div class="clickable-icon" aria-label="Toggle right sidebar"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></svg></div>
  </div>
</div>
```

The tabs and `+` stop before the bookmark icon.

```mockup
title: Narrow: the tabs shrink, the buttons stay
width: 360
height: 130
<style>
.demo { display: block; height: 120px; }
.demo .workspace-tabs { height: 100%; }
.demo .page { padding: var(--size-4-4); color: var(--text-muted); font-size: var(--font-ui-small); }
/* New in this ticket */
.workspace-tabs.mod-bookmarks-space > .workspace-tab-header-container { padding-right: calc(72px + var(--size-4-8)); }
</style>
<div class="workspace demo">
  <div class="workspace-split mod-root">
    <div class="workspace-tabs mod-top-right-space mod-bookmarks-space">
      <div class="workspace-tab-header-container">
        <div class="workspace-tab-header-container-inner"><div class="workspace-tab-header"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Home</div></div></div><div class="workspace-tab-header"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Work queue</div></div></div><div class="workspace-tab-header is-active"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg></div><div class="workspace-tab-header-inner-title">Meeting notes</div></div></div></div>
        <div class="workspace-tab-header-new-tab"><div class="clickable-icon" aria-label="New tab"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg></div></div>
        <div class="workspace-tab-header-spacer"></div>
      </div>
      <div class="page">A short pane: the bookmark bar is hidden.</div>
    </div>
  </div>
  <div class="workspace-corner-toggle sidebar-toggle-button mod-right">
    <div class="clickable-icon mod-bookmarks" aria-label="Bookmarks"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg></div>
    <div class="clickable-icon mod-bottom is-active" aria-label="Toggle Harness pane"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15h18"/></svg></div>
    <div class="clickable-icon" aria-label="Toggle right sidebar"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></svg></div>
  </div>
</div>
```

Tab names are cut short; no button is covered.

## Decisions

| Decision | Choice |
|---|---|
| Placement | Left of the Harness pane and right sidebar buttons (approved with the bookmark bar) |
| Icon or text | Icon only, `bookmark`, tooltip "Bookmarks" |
| Lines | One, in the title row; tabs shrink, nothing wraps |
| When empty | With no bookmarks the icon still shows and its list says "Empty". With the bar shown or turned off there is no icon and no extra room |
| Room | 104 px: today's 72 px plus one 30 px button and its 2 px gap |

Not doing: measuring the buttons' width in script. A fixed value matches how the two buttons get their room now.

## Plan

1. In `packages/base-theme/css/03-shell-and-trees.css`, directly after the `.mod-top-right-space` rule (the order matters, both have the same weight), add:

```css
.workspace-tabs.mod-bookmarks-space > .workspace-tab-header-container { padding-right: calc(72px + var(--size-4-8)); }
```

2. No new `ui.*` part and none missing. It reuses `clickable-icon` and the corner toggles.
3. The app half (the icon, and the `mod-bookmarks-space` class on the strip) is HELENITE-785's, in the Helenite app project. This rule is needed first; that ticket then takes the release that has it.

## Check

- `pnpm build`, `pnpm test`, `pnpm check:size`.
- In a test copy built with this theme, add the class `mod-bookmarks-space` to the top-right `.workspace-tabs` and a third button: with many tabs, at normal and narrow width, light and dark, the `+` ends before the first button. Also with the right sidebar open, where its strip takes the class.
