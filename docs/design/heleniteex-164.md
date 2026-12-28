# Install from the Hub

An **Install** button on each Community Hub page that opens Community plugins on that item. **To approve it, move its ticket to Up next.**

## Why

The Hub is where you read about a plugin, but it cannot take you to it. Every page says "To install: in Helenite, open Community plugins, choose Plugins and search “Outline”." You leave the page, run a command, pick a tab and type the name again. The [docs](../site/build/community-hub.mdx) list this under Limits: "The Hub lists and describes."

## What changes

- **Install** sits last at the top right of an item's page. The blue "To install" box goes away.
- It opens the Community plugins window on the right tab, with the name filled in and the item in the first row.
- From there it is today's install: the same questions, checks and **Turn on**. If you have it already, the row says so.

```mockup
title: The Hub page with Install
width: 760
height: 350
<style>.ch-name{margin:0;min-width:0;overflow-wrap:anywhere;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight)}.ch-actions{display:inline-flex;gap:var(--size-4-1);align-items:center}.ch-about{margin:0 0 var(--size-4-3);overflow-wrap:anywhere}.hel-callout{margin-block:0 var(--size-4-3)}.read p,.read ul{margin-block:0 var(--size-4-2)}</style><div class="hel-page is-readable"><div class="hel-toolbar" role="toolbar" aria-label="Entry"><h2 class="ch-name">Outline</h2><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><span class="ch-actions hel-toolbar-end"><button type="button" class="hel-button clickable-icon" aria-label="Open the source" title="Open the source"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button><button type="button" class="hel-button clickable-icon" aria-label="Copy link" title="Copy link"><svg class="svg-icon lucide-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button><button type="button" class="hel-button mod-cta" title="Opens Community plugins on this item">Install</button></span></div><p class="ch-about">A side pane with the headings of the note you are in: it marks where you are and a click goes there. By Helenite.</p><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Full access: a plugin without declared permissions can read and change every file and use the network.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Security</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Full access</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Network and secrets</dt><dd class="hel-kv-value">None declared, none found</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Checks</dt><dd class="hel-kv-value">2 warnings</dd></div></dl></div></div></div>
```

Look at the top right: the button takes the place of the box of instructions.

```mockup
title: What Install opens
width: 760
height: 420
<style>.ch-name{margin:0;min-width:0;overflow-wrap:anywhere;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight)}.ch-actions{display:inline-flex;gap:var(--size-4-1);align-items:center}.ch-about{margin:0 0 var(--size-4-3);overflow-wrap:anywhere}.hel-callout{margin-block:0 var(--size-4-3)}.read p,.read ul{margin-block:0 var(--size-4-2)}</style><div class="hel-page is-readable"><style>.stage .modal{position:relative;inset:auto;transform:none;margin:0 auto;width:100%;max-width:100%;max-height:none;box-sizing:border-box}.bar{display:flex;gap:var(--size-4-2);align-items:center}.bar input{flex:1;min-width:0}</style><div class="stage"><div class="modal hel-modal"><button type="button" class="modal-close-button clickable-icon" aria-label="Close" title="Close"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button><div class="modal-title">Community plugins and themes</div><div class="modal-content"><div class="hel-modal-body"><div class="hel-tabs" role="tablist"><button type="button" class="hel-tab is-active" role="tab">Plugins</button><button type="button" class="hel-tab" role="tab">Themes</button><button type="button" class="hel-tab" role="tab">Apps</button><button type="button" class="hel-tab" role="tab">Updates</button></div><div class="hel-toolbar bar"><input type="search" class="hel-input" value="Outline" aria-label="Filter plugins"><button type="button" class="hel-button clickable-icon" aria-label="Install several" title="Install several"><svg class="svg-icon lucide-list-checks" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/></svg></button></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Outline</div><div class="setting-item-description">Helenite · A side pane with the headings of the note you are in: it marks where you are and a click goes there.</div></div><div class="setting-item-control"><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><button type="button" class="hel-button">Install</button></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Example Outliner</div><div class="setting-item-description">Sample Author · Work with your lists like in an outliner.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Obsidian</span><span class="hel-badge is-default">Untested</span><button type="button" class="hel-button">Install</button></div></div></div></div></div></div></div>
```

The window you know, already on the item. Nothing is installed until you click here.

```mockup
title: The Hub page in a narrow pane
width: 380
height: 400
<style>.ch-name{margin:0;min-width:0;overflow-wrap:anywhere;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight)}.ch-actions{display:inline-flex;gap:var(--size-4-1);align-items:center}.ch-about{margin:0 0 var(--size-4-3);overflow-wrap:anywhere}.hel-callout{margin-block:0 var(--size-4-3)}.read p,.read ul{margin-block:0 var(--size-4-2)}</style><div class="hel-page is-readable"><div class="hel-toolbar" role="toolbar" aria-label="Entry"><h2 class="ch-name">Outline</h2><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><span class="ch-actions hel-toolbar-end"><button type="button" class="hel-button clickable-icon" aria-label="Open the source" title="Open the source"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button><button type="button" class="hel-button clickable-icon" aria-label="Copy link" title="Copy link"><svg class="svg-icon lucide-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button><button type="button" class="hel-button mod-cta" title="Opens Community plugins on this item">Install</button></span></div><p class="ch-about">A side pane with the headings of the note you are in: it marks where you are and a click goes there. By Helenite.</p><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Full access: a plugin without declared permissions can read and change every file and use the network.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Security</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Full access</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Network and secrets</dt><dd class="hel-kv-value">None declared, none found</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Checks</dt><dd class="hel-kv-value">2 warnings</dd></div></dl></div></div></div>
```


## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| What the button does | Opens Community plugins on the item | Installing straight from the Hub, which would let an app install full-trust code |
| Icon or text | The word **Install**, as in Community plugins | A `download` icon, which reads as "save a file" |
| Placement | Last at the top right | A button inside the box |
| Who may call it | Any app, only on your click, and it only opens the window | A new permission to approve |
| On the website, or in an older Helenite | Today's sentence, no button | A button that does nothing |
| Apps from another repository, retired items | No button; the text they have now | A button that ends in "cannot install" |

## Where it is built

**In the Helenite app first.** This needs one **new** call for apps; it does not exist today. I suggest `api.workspace.openListing(kind, id)`. What it builds on, checked in the code:

- `api.workspace.reveal` already works only on a click (`packages/apps-runtime/src/host/host.ts`), and its action is wired in `plugins/core-app-host/src/main.ts`. The new call follows it.
- Settings already reaches the plugin browser with `getPlugin('core-plugin-browser')` (`plugins/core-settings/src/main.ts`).
- `PluginBrowserModal` (`plugins/core-plugin-browser/src/browser-modal.ts`) keeps its tab and search text private, so it needs a way to be opened on an item.

**Then here:** `packages/community-hub/src/Entry.jsx` draws the button when the call exists.

## Not in the first version

"Installed" marks in the Hub's list, installing from the website, and installing apps from other repositories.
