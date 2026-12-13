# Community plugins: badges, warnings and scanned installs

Approve how the Community plugins window shows the registry's checks and installs what was checked (HELENITEEX-46, follows `heleniteex-33.md`).

## Why

The registry checks each Helenite extras item, but the window shows none of it and installs whatever an author released last.

## What changes for you

### Plugins tab (Themes rows look the same)

Extras rows get **Official**, **Verified** or **Community** in place of "Helenite extras", and a warning chip when the checks found something. Hover the chip for the list. Obsidian rows do not change.

```mockup
title: Plugins, normal width
width: 720
<div class="modal-title">Community plugins and themes</div>
<div class="hel-tabs" role="tablist"><button class="hel-tab is-active">Plugins</button><button class="hel-tab">Themes</button><button class="hel-tab">Apps</button><button class="hel-tab">Updates</button></div>
<div class="hel-toolbar"><input class="hel-input hel-search" type="search" placeholder="Filter plugins"></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">GitHub</div><div class="setting-item-description">0snug0 · One view of pull requests and commits.</div></div><div class="setting-item-control"><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><span class="hel-badge is-success">Works</span><button class="hel-button">Install</button></div></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Reading Tracker</div><div class="setting-item-description">Jane Doe · Track books from your notes.</div><span class="hel-chip is-warning" title="No declared permissions; No license file">2 warnings</span></div><div class="setting-item-control"><span class="hel-badge is-default" title="Passed the automated checks">Community</span><span class="hel-badge is-default">Untested</span><button class="hel-button">Install</button></div></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Dataview</div><div class="setting-item-description">blacksmithgu · Query your notes.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Obsidian</span><span class="hel-badge is-success">Works</span><button class="hel-button">Install</button></div></div>
```

```mockup
title: Plugins, narrow
width: 340
<div class="modal-title">Community plugins and themes</div>
<div class="hel-tabs" role="tablist"><button class="hel-tab is-active">Plugins</button><button class="hel-tab">Themes</button><button class="hel-tab">Apps</button><button class="hel-tab">Updates</button></div>
<div class="hel-toolbar"><input class="hel-input hel-search" type="search" placeholder="Filter plugins"></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Reading Tracker</div><div class="setting-item-description">Jane Doe · Track books from your notes.</div><span class="hel-chip is-warning" title="No declared permissions; No license file">2 warnings</span></div><div class="setting-item-control"><span class="hel-badge is-default">Community</span><span class="hel-badge is-default">Untested</span><button class="hel-button">Install</button></div></div>
```

### Install confirmation

The trust warning stays first. Below it: the version and badge, what the item asks for, and each warning in words.

```mockup
title: Confirmation, normal width
width: 520
<div class="modal-title">Install Reading Tracker?</div>
<div class="hel-callout is-warning"><div class="hel-callout-text">Community plugins are full-trust code. Once enabled, a plugin can read and write every file in the vault, use the network and run programs on your computer. Only install plugins from authors you trust.</div></div>
<p>Source: github.com/jane/reading-tracker</p>
<p>Version 2.0.1 <span class="hel-badge is-default">Community</span></p>
<h4>Asks for</h4>
<dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Network</dt><dd class="hel-kv-value">openlibrary.org</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Vault files</dt><dd class="hel-kv-value">Found in the code, not declared</dd></div></dl>
<h4>Warnings</h4>
<ul><li>Uses the vault's files without declaring it.</li><li>The repository has no license.</li></ul>
<p>Installs to: every project (yours). Status: Untested.</p>
<div class="modal-button-container"><button class="hel-button">Cancel</button><button class="hel-button mod-warning">Install plugin</button></div>
```

```mockup
title: Confirmation, narrow, nothing asked and no warnings
width: 340
<div class="modal-title">Install Kanban?</div>
<div class="hel-callout is-warning"><div class="hel-callout-text">Community plugins are full-trust code. Only install plugins from authors you trust.</div></div>
<p>Source: github.com/0snug0/helenite-extras</p>
<p>Version 1.2.0 <span class="hel-badge is-success">Official</span></p>
<h4>Asks for</h4>
<p>Nothing declared or found.</p>
<p>Installs to: every project (yours). Status: Works.</p>
<div class="modal-button-container"><button class="hel-button">Cancel</button><button class="hel-button mod-warning">Install plugin</button></div>
```

### Apps tab

An app from another repository cannot be installed from here yet. Its row opens the Community Hub page with the manual steps, instead of an Install button that fails.

```mockup
title: Apps, normal width
width: 720
<div class="hel-toolbar"><input class="hel-input hel-search" type="search" placeholder="Filter apps"></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Media</div><div class="setting-item-description">Helenite · Movies, TV and downloads in one app.</div><span class="hel-chip is-warning">1 warning</span></div><div class="setting-item-control"><span class="hel-badge is-success">Official</span><button class="hel-button">Install</button></div></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Habit Grid</div><div class="setting-item-description">Sam Lee · Habits from your daily notes.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Community</span><button class="hel-button hel-button-icon clickable-icon" aria-label="How to install"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg></button></div></div>
```

```mockup
title: Apps, narrow
width: 340
<div class="hel-toolbar"><input class="hel-input hel-search" type="search" placeholder="Filter apps"></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Habit Grid</div><div class="setting-item-description">Sam Lee · Habits from your daily notes.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Community</span><button class="hel-button hel-button-icon clickable-icon" aria-label="How to install"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg></button></div></div>
```

### Updates tab

For an item from another repository, the offered version is the scanned one, never a newer unscanned release. Such a row carries the badge and chip.

```mockup
title: Updates, normal width
width: 720
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Reading Tracker</div><div class="setting-item-description">2.0.1 → 2.1.0</div><span class="hel-chip is-warning">1 warning</span></div><div class="setting-item-control"><span class="hel-badge is-default">Community</span><span class="hel-badge is-default">Untested</span><button class="hel-button">Update</button></div></div>
```

```mockup
title: Updates, narrow, nothing newer (as today)
width: 340
<div class="hel-empty">Everything installed here is up to date.</div>
```

### When the registry's list cannot be read, or an item fails

```mockup
title: List unreadable, normal width
width: 720
<div class="hel-callout is-warning"><div class="hel-callout-text">Badges and warnings could not be loaded.</div><button class="hel-button hel-callout-action">Try again</button></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">GitHub</div><div class="setting-item-description">0snug0 · One view of pull requests and commits.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Helenite extras</span><span class="hel-badge is-success">Works</span><button class="hel-button">Install</button></div></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Reading Tracker</div><div class="setting-item-description">Jane Doe · Track books from your notes.</div></div><div class="setting-item-control"><span class="hel-badge is-default">Helenite extras</span><span class="hel-badge is-default">Untested</span><span class="hel-status-text">Not checked yet</span></div></div>
```

```mockup
title: Failed checks, narrow
width: 340
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Reading Tracker</div><div class="setting-item-description">Jane Doe · Track books from your notes.</div><span class="hel-chip is-warning" title="A hard-coded API key.">1 warning</span></div><div class="setting-item-control"><span class="hel-badge is-default">Community</span><span class="hel-status-text">Failed checks</span></div></div>
```

## Decisions to lock

1. **Badge placement:** the registry badge (word) replaces "Helenite extras" on extras rows.
2. **Warnings:** one "N warnings" chip on its own line under the description; no chip when there are none. Capabilities show only in the confirmation.
3. **Confirmation:** version and badge, then "Asks for", then "Warnings" (left out when empty). Empty "Asks for" reads "Nothing declared or found."
4. **Other repositories:** install and update only the scanned version, every file matched to its hash. No scan, no install: "Not checked yet". A failed check: "Failed checks".
5. **This repository's items:** install as today, without the hash check (the list is built from `main`, installs come from the release, so hashes can differ).
6. **List unreadable:** one warning line with Try again; this repository's items still install.
7. **Apps from other repositories:** an icon button (arrow) to the Hub page, in place of Install.

## Not doing

Themes get no update check (there is none today). The Plugins settings page looks the same, but its updates follow decision 4.

> [!warning] The list is not online yet
> `index.json` answers 404 until GitHub Pages is switched on for `helenite-extras` (Settings → Pages → Source: GitHub Actions). Until then the window shows the "could not be loaded" line.

## Build notes

Work in the **app repo**, from `origin/main` (it renamed Home to "You"), after HELENITEEX-45, which changes `extras.ts`.

Parts reused: `ui.settings.row`, `ui.badge`, `ui.chip`, `ui.callout`, `ui.keyValue`, `ui.statusText`, `ui.button` (icon), `ui.tabs`, `ui.searchInput`, `ui.errorState`, `ui.dialog`. Missing: none.

| File in `plugins/core-plugin-browser/` | Change |
| --- | --- |
| `src/types.ts` | `Endpoints.hub`; `InstallRecord.pinned` |
| `src/registry.ts` (new) | Read and validate `index.json` (5 MB cap); badge, capability names; `pinFor(entry)` → tag, version, hashes, or why not |
| `src/registry-ui.ts` (new) | Badge and chip on a row; confirmation section |
| `src/install.ts`, `src/extras.ts` | Pinned install for `repo` plugins and themes |
| `src/updates.ts`, `src/updater.ts`, `src/main.ts` | Updates, including `PluginUpdater`, follow the pin |
| `src/browser-modal.ts`, `src/trust-modal.ts` | Use the above |
| `test/mock-github.ts`, `test/*.test.ts` | Cases below |

Steps:

1. `registry.ts`: match an entry by `id`, `kind` and, for `repo` entries, `repo`. Loaded beside the catalog; a confirmation waits for it. Copy the capability names from `packages/registry/src/words.js` (the app's `extras/` copy does not have that package yet).
2. Pinned download: `GET /repos/<repo>/releases/tags/<tag>`, where `<tag>` is `changelog[0].version`, then `v` + it. Plugins and themes both take their files from that release's assets (the scanner hashed those). Refuse if a downloaded file is missing from `files` or differs, or a file in `files` that the install needs is missing. Nothing is written on refusal.
3. Updates: a plugin is pinned if the catalog lists it as a `repo` entry with its install record's repository, or the record says `pinned`. Offer only when the scanned version is newer. Without a scan, report it with the unchecked ones ("has no scan to update from"), never fall back to latest.
4. Draw the rows and confirmation.

Check:

- Tests: newer unscanned release is not installed or offered; changed hash refuses and leaves the old install; extra or missing file refuses; `index.json` 404 (repo entry blocked, path entry installs); failed finding blocks; `PluginUpdater.update` follows the pin.
- `pnpm typecheck`, `pnpm test`, `pnpm check:size` (files under 500 lines).
- In the app, against a mock `hub` endpoint: screenshot each mockup state at normal and narrow width, light and dark, with a long name.
