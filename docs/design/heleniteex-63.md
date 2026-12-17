# Website usage tracker (HELENITEEX-63)

A browser extension records which sites you use and, for Reddit, every post you open or vote on. A Helenite plugin reads that from a folder in your vault and shows it. Nothing leaves the machine. Please approve the approach and the screens below.

## Why

"Keep track of website usage, especially sites I use daily, and how I use them" (for example every Reddit post clicked, upvoted, downvoted). The extension sees the browser; only the plugin can show it in Helenite. Neither is useful alone.

## Approach (my pick)

**A general per-site model, with Reddit as the first site adapter. The extension writes append-only JSONL files into a vault folder; the plugin reads them with `fs:vault` only.**

| Decision | Pick | Other options and why not |
| --- | --- | --- |
| Transport | Extension writes `Website Usage/events-YYYY-MM-DD.jsonl` in the vault, through the browser's folder-picker (File System Access). The user picks the folder once in the extension's options. The plugin needs `fs:vault` and no `net:*`. | Localhost bridge: the plugin would need a listening port and a `net` permission, which the ticket forbids. Native messaging: needs an installed host program and a per-browser manifest. |
| Scope | Every site gets a visit record (domain, active seconds, day). A site adapter adds detail. Reddit is the first adapter. | Reddit only: throws away "sites I use daily". |
| Storage | The JSONL files are the store: plain, greppable, deletable by hand. The plugin's `data.json` holds only settings and a rollup cache that it can rebuild. | A database in `data.json`: grows without bound and hides the data from the user. |
| Daily sites | Derived in the plugin: used on 5 or more of the last 7 days gets a **Daily** badge. | A list the user maintains by hand. |
| Control | The plugin owns settings (pause, detail sites, never-record sites) and writes `_config.json` into the same folder; the extension re-reads it on every flush. | Two settings pages that can disagree. |

### What is stored (privacy)

- **Every site:** domain, day, active seconds (tab focused and not idle). No path, no title, no query string.
- **Detail sites (Reddit by default; the user can add more):** path without query or hash, plus for Reddit: post id, subreddit, post title and the action: `open`, `upvote`, `downvote`, `unvote`, `save`, `unsave`, `comment` (that one was made, never its text), `share`, `hide`.
- **Never:** page content, comment or message text, cookies, form fields, incognito windows.
- **Pause and exclude:** the pause toggle (also an icon in the view header), a never-record list (also a button in the extension popup). A never-recorded site writes nothing, not even a domain.
- **Delete:** per site (trash icon on the site page), older than N days, or everything. Each asks for confirmation (`ui.confirm`) and deletes the files' lines in the vault folder.
- If the browser loses the folder permission, events wait in the extension (shown as "Waiting to save" in its popup) and are written when the user grants it again.

Reddit detection lives in one adapter file (`sites/reddit.ts`) with the selectors for new and old Reddit and tests against saved page fixtures; Reddit's markup changes, so this is the part most likely to need upkeep.

## Screens

Plugin view "Website usage" (opened from a ribbon icon and a command), settings tab, and the extension popup. Back and Forward walk overview, site page. Drawn from the Homepage and Kanban plugins' structure: `ui.*` parts only, theme tokens only. Icons in the mockups are approximations of Lucide's.

### 1. Overview

Header: pause and settings icon buttons (no New button: nothing is created by hand). Range selector, one row of three headline numbers (one per line when narrow), and a list of sites, daily ones first. A row opens the site page.

```mockup
title: Usage, overview
width: 560
height: 360
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>Website usage</b></div><button class="hel-button" aria-label="Pause recording" title="Pause recording"><i data-i="pause"></i></button><button class="hel-button" aria-label="Settings" title="Settings"><i data-i="settings"></i></button></div><div class="hel-segmented" role="group" aria-label="Range"><button class="hel-segment" aria-pressed="false">Today</button><button class="hel-segment" aria-pressed="false">7 days</button><button class="hel-segment" aria-pressed="true">30 days</button></div><div class="stats"><div class="stat"><span class="hel-stat-value">5h 12m</span><span class="hel-stat-label muted">Active</span></div><div class="stat"><span class="hel-stat-value">14</span><span class="hel-stat-label muted">Sites</span></div><div class="stat"><span class="hel-stat-value">63</span><span class="hel-stat-label muted">Reddit posts</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Sites</span> <span class="hel-list-group-count muted">14</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">reddit.com <span class="hel-badge">Daily</span></div><div class="sub">22 of 30 days · 63 posts</div></div><span class="hel-list-row-meta muted">2h 40m</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">github.com <span class="hel-badge">Daily</span></div><div class="sub">28 of 30 days</div></div><span class="hel-list-row-meta muted">1h 55m</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">news.ycombinator.com</div><div class="sub">9 of 30 days</div></div><span class="hel-list-row-meta muted">25m</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">youtube.com</div><div class="sub">12 of 30 days</div></div><span class="hel-list-row-meta muted">18m</span></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Usage, overview (narrow)
width: 320
height: 420
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>Website usage</b></div><button class="hel-button" aria-label="Pause recording" title="Pause recording"><i data-i="pause"></i></button><button class="hel-button" aria-label="Settings" title="Settings"><i data-i="settings"></i></button></div><div class="hel-segmented" role="group" aria-label="Range"><button class="hel-segment" aria-pressed="false">Today</button><button class="hel-segment" aria-pressed="false">7 days</button><button class="hel-segment" aria-pressed="true">30 days</button></div><div class="stats col"><div class="stat"><span class="hel-stat-value">5h 12m</span><span class="hel-stat-label muted">Active</span></div><div class="stat"><span class="hel-stat-value">14</span><span class="hel-stat-label muted">Sites</span></div><div class="stat"><span class="hel-stat-value">63</span><span class="hel-stat-label muted">Reddit posts</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Sites</span> <span class="hel-list-group-count muted">14</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">reddit.com <span class="hel-badge">Daily</span></div><div class="sub">22 of 30 days · 63 posts</div></div><span class="hel-list-row-meta muted">2h 40m</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">github.com <span class="hel-badge">Daily</span></div><div class="sub">28 of 30 days</div></div><span class="hel-list-row-meta muted">1h 55m</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><div class="grow"><div class="hel-list-row-title">news.ycombinator.com</div><div class="sub">9 of 30 days</div></div><span class="hel-list-row-meta muted">25m</span></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

### 2. Site page (Reddit shown)

Same shell for any site. Detail sites list what was done, newest first, with an icon per action (opened, upvoted, downvoted, saved) and a tooltip naming it. Other sites show only a per-day time list. Trash icon deletes this site's data.

```mockup
title: Reddit detail
width: 560
height: 360
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>reddit.com</b> <span class="hel-badge">Daily</span></div><button class="hel-button" aria-label="Delete reddit.com data" title="Delete reddit.com data"><i data-i="trash"></i></button></div><div class="hel-segmented" role="group" aria-label="Range"><button class="hel-segment" aria-pressed="false">Today</button><button class="hel-segment" aria-pressed="true">7 days</button><button class="hel-segment" aria-pressed="false">30 days</button></div><div class="stats"><div class="stat"><span class="hel-stat-value">41</span><span class="hel-stat-label muted">Opened</span></div><div class="stat"><span class="hel-stat-value">18</span><span class="hel-stat-label muted">Votes</span></div><div class="stat"><span class="hel-stat-value">2h 40m</span><span class="hel-stat-label muted">Active</span></div></div>
<div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Today</span> <span class="hel-list-group-count muted">4</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="up" title="Upvoted"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Why does my sourdough collapse?</div><div class="sub">r/Breadit · 14:02</div></div></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="open" title="Opened"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">How do I learn Rust fast</div><div class="sub">r/learnprogramming · 13:48</div></div></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="down" title="Downvoted"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Hot take: tabs beat spaces</div><div class="sub">r/programming · 13:31</div></div></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="mark" title="Saved"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Free local-first note apps</div><div class="sub">r/selfhosted · 12:10</div></div></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Reddit detail (narrow)
width: 320
height: 400
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>reddit.com</b> <span class="hel-badge">Daily</span></div><button class="hel-button" aria-label="Delete reddit.com data" title="Delete reddit.com data"><i data-i="trash"></i></button></div><div class="hel-segmented" role="group" aria-label="Range"><button class="hel-segment" aria-pressed="false">Today</button><button class="hel-segment" aria-pressed="true">7 days</button><button class="hel-segment" aria-pressed="false">30 days</button></div><div class="stats col"><div class="stat"><span class="hel-stat-value">41</span><span class="hel-stat-label muted">Opened</span></div><div class="stat"><span class="hel-stat-value">18</span><span class="hel-stat-label muted">Votes</span></div><div class="stat"><span class="hel-stat-value">2h 40m</span><span class="hel-stat-label muted">Active</span></div></div>
<div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Today</span> <span class="hel-list-group-count muted">4</span></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="up" title="Upvoted"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Why does my sourdough collapse?</div><div class="sub">r/Breadit · 14:02</div></div></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="open" title="Opened"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">How do I learn Rust fast</div><div class="sub">r/learnprogramming · 13:48</div></div></div><div class="hel-list-row" style="display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) 0"><i data-i="down" title="Downvoted"></i><div class="grow"><div class="hel-list-row-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Hot take: tabs beat spaces</div><div class="sub">r/programming · 13:31</div></div></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

### 3. Empty state (extension not connected)

```mockup
title: Empty, extension not connected
width: 560
height: 300
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>Website usage</b></div><button class="hel-button" aria-label="Pause recording" title="Pause recording"><i data-i="pause"></i></button><button class="hel-button" aria-label="Settings" title="Settings"><i data-i="settings"></i></button></div><div class="hel-empty" style="text-align:center;padding:var(--size-4-8) var(--size-4-2)">No usage recorded yet.<div class="sub" style="margin-top:var(--size-4-2)">1. Install the Helenite usage extension.<br>2. In its options, pick this vault's “Website Usage” folder.</div><div style="margin-top:var(--size-4-3)"><button class="hel-button mod-cta">Open the extension steps</button></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Empty, extension not connected (narrow)
width: 320
height: 300
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>Website usage</b></div><button class="hel-button" aria-label="Pause recording" title="Pause recording"><i data-i="pause"></i></button><button class="hel-button" aria-label="Settings" title="Settings"><i data-i="settings"></i></button></div><div class="hel-empty" style="text-align:center;padding:var(--size-4-8) var(--size-4-2)">No usage recorded yet.<div class="sub" style="margin-top:var(--size-4-2)">1. Install the Helenite usage extension.<br>2. In its options, pick this vault's “Website Usage” folder.</div><div style="margin-top:var(--size-4-3)"><button class="hel-button mod-cta">Open the extension steps</button></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

### 4. Settings tab

```mockup
title: Settings tab
width: 560
height: 380
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><style>.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}</style><div class="pane"><b>Recording</b>
<div class="sr"><div class="grow">Pause recording<div class="sub">Nothing is written while paused.</div></div><label class="hel-toggle"><input type="checkbox"><span class="hel-toggle-check"></span></label></div>
<div class="sr"><div class="grow">Keep path and title for<div class="sub">Other sites record only the domain and active time.</div></div><span class="hel-chip">reddit.com</span></div>
<div class="sr"><div class="grow">Never record<div class="sub">Added by the extension's toolbar button too.</div></div><span class="hel-chip">bank.example</span></div>
<b>Data</b>
<div class="sr"><div class="grow">Delete older than<div class="sub">Off keeps everything.</div></div><select class="hel-select dropdown"><option>Never</option><option>90 days</option></select></div>
<div class="sr"><div class="grow">Delete all usage data<div class="sub">Removes every file in the folder.</div></div><button class="hel-button mod-warning">Delete…</button></div></div>
```

```mockup
title: Settings tab (narrow)
width: 320
height: 380
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><style>.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}</style><div class="pane"><b>Recording</b>
<div class="sr"><div class="grow">Pause recording<div class="sub">Nothing is written while paused.</div></div><label class="hel-toggle"><input type="checkbox"><span class="hel-toggle-check"></span></label></div>
<div class="sr"><div class="grow">Keep path and title for<div class="sub">Other sites record only the domain and active time.</div></div><span class="hel-chip">reddit.com</span></div>
<div class="sr"><div class="grow">Never record<div class="sub">Added by the extension's toolbar button too.</div></div><span class="hel-chip">bank.example</span></div>
<b>Data</b>
<div class="sr"><div class="grow">Delete older than<div class="sub">Off keeps everything.</div></div><select class="hel-select dropdown"><option>Never</option><option>90 days</option></select></div>
<div class="sr"><div class="grow">Delete all usage data<div class="sub">Removes every file in the folder.</div></div><button class="hel-button mod-warning">Delete…</button></div></div>
```

### 5. Extension popup

A fixed 320 px surface, so one mockup. It shows status only; settings stay in Helenite. Its pause and options icons mirror the plugin's.

```mockup
title: Extension popup (fixed 320 wide)
width: 320
height: 220
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.stats{display:flex;gap:var(--size-4-6)}.stats.col{flex-direction:column;gap:var(--size-4-1)}.stat{display:flex;gap:var(--size-4-2);align-items:baseline}.hel-stat-value{font-size:var(--font-ui-large);font-weight:600}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}</style><div class="pane"><div class="row"><div class="grow"><b>Usage tracker</b></div><button class="hel-button" aria-label="Pause recording" title="Pause recording"><i data-i="pause"></i></button><button class="hel-button" aria-label="Options" title="Options"><i data-i="settings"></i></button></div><div class="row"><span class="hel-status-dot"></span><span class="grow">Saving to “Website Usage”</span></div><div class="stats col"><div class="stat"><span class="hel-stat-value">1h 12m</span><span class="hel-stat-label muted">Today</span></div><div class="stat"><span class="hel-stat-value">0</span><span class="hel-stat-label muted">Waiting to save</span></div></div><button class="hel-button">Never record this site</button></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M7 5l12 7-12 7z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',up:'<path d="M12 4l7 8h-4v8H9v-8H5z"/>',down:'<path d="M12 20l-7-8h4V4h6v8h4z"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',mark:'<path d="M6 4h12v17l-6-4-6 4z"/>',chev:'<path d="M9 6l6 6-6 6"/>',open:'<path d="M7 17L17 7M8 7h9v9"/>',arrow:'<path d="M15 6l-6 6 6 6"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

## Design-system parts

Reused: `ui.segmented` (range), `ui.listGroup` and `ui.listRow` (sites and posts), `ui.badge` (Daily), `ui.statTiles` (headline numbers, one line; one per line narrow), `ui.emptyState`, `ui.button` (icon-only with tooltip, `pause`, `play`, `settings`, `trash`), `ui.confirm`, `ui.settings.*` and `ui.chip` (settings tab), `ui.dropdown`, `ui.toggle`. **Missing:** none. The extension popup and options page are not Helenite UI, so they use the same tokens through a small stylesheet in the extension, not `ui.*`.

## Decisions to lock

1. **Transport:** vault folder of JSONL files via the browser's folder picker; plugin permission `fs:vault` only.
2. **Scope:** general per-site model, Reddit the first adapter.
3. **Privacy default:** domain plus active time everywhere, path and title only for detail sites, no incognito, no text.
4. **Daily:** 5 of the last 7 days, derived.
5. **Placement:** ribbon icon `bar-chart-3` and command open one view; pause and settings are icon-only buttons at the header's top right; no New button.
6. **Lists:** one line per site or post (title, then sub line), headline numbers one row wide, one per line narrow.
7. **Empty state:** the two-step setup message, no zeros.
8. **Chrome first** (File System Access); Firefox is a follow-up.

## Steps

1. Event format and `_config.json` schema in a shared `usage-schema` module (types and parse/validate), used by both parts.
2. Plugin `catalog/plugins/website-usage/`: scaffold with `create-helenite --template plugin`, `manifest.json` with `permissions: ["fs:vault"]`, `store.ts` (read JSONL, aggregate, delete), `config.ts`, `view.ts` (overview and site page, state `{page, domain}` for Back/Forward), `settings.ts`. Tests for aggregation and the Daily rule.
3. Extension `browser-extensions/usage-tracker/` (MV3: background service worker, content script, options page, popup, esbuild); add `browser-extensions/*` to `pnpm-workspace.yaml`. Active-time tracking, buffered writer with the folder handle in IndexedDB, config reader.
4. Reddit adapter with fixtures and tests (post open, votes, save, comment made).
5. Docs page for the plugin and the extension install steps.

Stage 2 and 1 first; the extension can follow in a second ticket if wanted.

## How to check

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`; design check on the plugin; screenshots of each screen above in light, dark, narrow, and empty.
- Load the extension unpacked, pick the folder, open a Reddit post, vote, and see the lines in the file and the rows in the view.
- Confirm in the extension's manifest and the plugin's manifest: no `net:*`, no host permissions beyond the sites and `storage`, `idle`, `tabs` (active tab only).

## Not doing

Firefox and Safari, syncing between machines, charts beyond the lists, tracking other sites' interactions (adapters can be added later), any upload.
