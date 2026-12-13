# Publish tab and `create-helenite --submit`

Approve how the Publish page and the submit command behave (HELENITEEX-38, part of HELENITEEX-33).

**Change to the approved design: adds, not big.** The Publish screen is built as [approved](heleniteex-33.md); this only adds the states it did not draw, and no other task builds on them.

## Why

Listing a plugin, app or theme on the Community Hub means writing a registry file by hand. Publish checks the project, shows where its listing stands and submits it.

## The screen

Route `page=publish&project=<slug>`, plus `edit=1` for Edit listing, so Back and Forward walk the projects and the edit form. No Back button is drawn.

```mockup
title: Before: Plugin Studio's page strip today
width: 560
<div class="hel-page">
  <div class="hel-toolbar is-sticky"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab is-active">Check</button></div></div>
  <div class="hel-toolbar"><select class="hel-select dropdown"><option>Reading Tracker (vault app) · Apps/Reading Tracker</option></select><button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button></div>
</div>
```

```mockup
title: Publish, normal width: not listed
width: 760
<div class="hel-page is-readable">
  <div class="hel-toolbar is-sticky"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab">Check</button><button class="hel-tab is-active">Publish</button></div></div>
  <div class="hel-toolbar"><select class="hel-select dropdown"><option>Reading Tracker (vault app) · Apps/Reading Tracker</option></select><button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button></div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Not listed · Ready to submit, 1 warning</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Checks</div></div><div class="hel-card-body"><div class="hel-list-row has-sub"><div class="hel-list-row-title">No license file</div><span class="hel-badge is-warning hel-list-row-status">Warning</span><div class="hel-list-row-sub">Add a LICENSE file to the project.</div></div></div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Reading Tracker</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">2.0.1</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Reads notes</dd></div></dl><div class="hel-field is-fill"><label class="hel-field-label">GitHub repository</label><div class="hel-field-control"><input class="hel-input" placeholder="owner/name" value=""></div></div><div class="hel-field is-fill"><label class="hel-field-label">Author</label><div class="hel-field-control"><input class="hel-input" placeholder="Shown on the Hub" value=""></div></div><div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Productivity</option></select></div></div><div class="hel-field is-fill"><label class="hel-field-label">Screenshot links</label><div class="hel-field-control"><input class="hel-input" placeholder="https://… (optional)" value=""></div></div></div></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button><button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button></div>
</div>
```

```mockup
title: Publish, narrow: listed, a new version waiting
width: 340
<div class="hel-page">
  <div class="hel-toolbar is-sticky"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab">Check</button><button class="hel-tab is-active">Publish</button></div></div>
  <div class="hel-toolbar"><select class="hel-select dropdown"><option>Reading Tracker (vault app)</option></select><button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button></div>
  <div class="hel-callout is-info"><span class="hel-callout-text">Listed at 2.0.1 by Sam · your folder is 2.1.0. Publish a GitHub release and the Hub picks it up overnight.</span></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg>View on the Hub</button><button class="hel-button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>Edit listing</button></div>
</div>
```

```mockup
title: Publish, narrow: not listed, long name
width: 340
<div class="hel-page">
  <div class="hel-toolbar is-sticky"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab">Check</button><button class="hel-tab is-active">Publish</button></div></div>
  <div class="hel-toolbar"><select class="hel-select dropdown"><option>Reading Tracker with a very long name (vault app)</option></select><button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button></div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Not listed · Ready to submit</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Reading Tracker with a very long name</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">2.0.1</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Reads notes, Network: api.example.com</dd></div></dl><div class="hel-field is-fill"><label class="hel-field-label">GitHub repository</label><div class="hel-field-control"><input class="hel-input" placeholder="owner/name" value=""></div></div><div class="hel-field is-fill"><label class="hel-field-label">Author</label><div class="hel-field-control"><input class="hel-input" placeholder="Shown on the Hub" value=""></div></div><div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Productivity</option></select></div></div><div class="hel-field is-fill"><label class="hel-field-label">Screenshot links</label><div class="hel-field-control"><input class="hel-input" placeholder="https://… (optional)" value=""></div></div></div></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button><button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button></div>
</div>
```

The page strip gains a fifth tab; everything under it is one column that fits 340 px.

## Added states

```mockup
title: A check fails: Submit is off
width: 520
<div class="hel-page">
  <div class="hel-callout is-danger"><span class="hel-callout-text">Not listed · 1 check to fix before you can submit</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Checks</div></div><div class="hel-card-body"><div class="hel-list-row has-sub"><div class="hel-list-row-title">A secret is written in the code</div><span class="hel-badge is-danger hel-list-row-status">Fail</span><div class="hel-list-row-sub">src/api.js holds what looks like an API key. Remove it.</div></div><div class="hel-list-row has-sub"><div class="hel-list-row-title">No license file</div><span class="hel-badge is-warning hel-list-row-status">Warning</span><div class="hel-list-row-sub">Add a LICENSE file to the project.</div></div></div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Reading Tracker</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">2.0.1</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Reads notes</dd></div></dl><div class="hel-field is-fill"><label class="hel-field-label">GitHub repository</label><div class="hel-field-control"><input class="hel-input" placeholder="owner/name" value="sam/reading-tracker"></div></div><div class="hel-field is-fill"><label class="hel-field-label">Author</label><div class="hel-field-control"><input class="hel-input" placeholder="Shown on the Hub" value="Sam"></div></div><div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Productivity</option></select></div></div><div class="hel-field is-fill"><label class="hel-field-label">Screenshot links</label><div class="hel-field-control"><input class="hel-input" placeholder="https://… (optional)" value=""></div></div></div></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button><button class="hel-button mod-cta" disabled><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button></div>
</div>
```

```mockup
title: Listed, retired, and the Hub's list unreadable
width: 520
<div class="hel-page">
  <div class="hel-callout is-success"><span class="hel-callout-text">Listed at 2.0.1 by Sam</span></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg>View on the Hub</button><button class="hel-button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>Edit listing</button></div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Retired: replaced by Library.</span></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg>View on the Hub</button><button class="hel-button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>Edit listing</button></div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Could not check whether this is listed. The checks below still work.</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Checks</div></div><div class="hel-card-body"><div class="hel-list-row has-sub"><div class="hel-list-row-title">No license file</div><span class="hel-badge is-warning hel-list-row-status">Warning</span><div class="hel-list-row-sub">Add a LICENSE file to the project.</div></div></div></div>
</div>
```

```mockup
title: Edit listing (its own screen) with a bad value
width: 520
<div class="hel-page">
  <div class="hel-callout is-success"><span class="hel-callout-text">Listed at 2.0.1 by Sam</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Reading Tracker</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">2.0.1</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Reads notes</dd></div></dl><div class="hel-field is-fill is-invalid"><label class="hel-field-label">GitHub repository</label><div class="hel-field-control"><input class="hel-input" placeholder="owner/name" value="reading tracker"></div><div class="hel-field-error">Write it as owner/name.</div></div><div class="hel-field is-fill"><label class="hel-field-label">Author</label><div class="hel-field-control"><input class="hel-input" placeholder="Shown on the Hub" value="Sam"></div></div><div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Productivity</option></select></div></div><div class="hel-field is-fill"><label class="hel-field-label">Screenshot links</label><div class="hel-field-control"><input class="hel-input" placeholder="https://… (optional)" value="https://example.com/a.png"></div></div></div></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button><button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button></div>
  <div class="hel-callout is-success"><span class="hel-callout-text">Sent to your agent. Follow it in the chat.</span></div>
</div>
```

```mockup
title: A project inside helenite-extras: no repository box
width: 520
<div class="hel-page">
  <div class="hel-callout is-warning"><span class="hel-callout-text">Not listed · Ready to submit</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Kanban</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">1.2.0</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Full access</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Source</dt><dd class="hel-kv-value">This repository · catalog/plugins/helenite-kanban</dd></div></dl><div class="hel-field is-fill"><label class="hel-field-label">Author</label><div class="hel-field-control"><input class="hel-input" placeholder="Shown on the Hub" value="Helenite"></div></div><div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Productivity</option></select></div></div><div class="hel-field is-fill"><label class="hel-field-label">Screenshot links</label><div class="hel-field-control"><input class="hel-input" placeholder="https://… (optional)" value=""></div></div></div></div>
  <div class="hel-toolbar"><button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button><button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button></div>
</div>
```

```mockup
title: No project, and a folder with nothing to list
width: 520
<div class="hel-page">
  <div class="hel-empty">No project to publish yet. Create looks after new ones: plugins in Projects/, apps in Apps/.</div>
  <div class="hel-toolbar"><button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>Create a project</button></div>
  <div class="hel-callout is-info"><span class="hel-callout-text">This folder has nothing to list: it needs an app.md or a manifest.json.</span></div>
</div>
```

Parts reused: `ui.tabs`, `toolbar`, `dropdown`, `button`, `callout`, `card`, `listRow`, `badge`, `keyValue`, `field`, `textInput`, `emptyState`, `errorState`, `loadingState`, `notice`. **Missing from the design system: nothing.**

## Decisions to lock

| # | Decision (all my calls) |
| --- | --- |
| 1 | Placement: status, then Checks, then Listing, then buttons at the bottom right. Submit is last and primary |
| 2 | Icon or text: re-check is icon only with a tooltip. Command, Submit, View on the Hub and Edit listing have icon and word |
| 3 | One line or several: a finding is two lines (title and badge, then what to do); the status sentence wraps |
| 4 | Empty: no findings means no Checks card. No project shows Check's empty state with Create a project |
| 5 | A failed check turns Submit off. Command stays; it refuses with the same findings |
| 6 | The Hub list unreadable: say so, and keep checks, form and buttons working |
| 7 | A listed entry names its author, so someone else's entry with the same id is visible |
| 8 | Projects inside helenite-extras are listed by folder, so no repository box |
| 9 | Retiring has no button: it is a pull request that sets `deprecated`, explained in the publishing docs |
| 10 | Plugin Studio gains two permissions, so you are asked once again: it reaches `https://0snug0.github.io`, and reads `LICENSE` and `package.json` files |

## Not doing

The Hub and website (HELENITEEX-37), the scanner and its rules (HELENITEEX-36), changes to the Check tab, listing installed themes (no app may read `.helenite/`).

## Plan

Build on `initiative/HELENITEEX-33` after HELENITEEX-35 and 36. **Use their real APIs** (entry fields, category list, id rule, `deprecated` shape, the scanner's input and file selection); do not invent parallel ones.

### Plugin Studio (`packages/plugin-studio`)

| File | What |
| --- | --- |
| `src/App.jsx` | Fifth entry in `PAGES` |
| `src/pages/Publish.jsx` | The page, laid out like `pages/Check.jsx`: `findProjects`, the `Kit` glue, `useStored` |
| `src/pages/publish/run.js` | Read the project's files, run `packages/registry`, build the entry |
| `src/pages/publish/status.js` | Fetch `index.json` with `api.net.fetch`, match by id, pick the status |
| `src/pages/publish/listing.js` | Listing card and buttons. Values kept per project in `publish:listing:<slug>` |
| `src/pages/publish/brief.js` | The Submit message: run `create-helenite --submit`, fix fails, add or update `registry/<id>.json`, ask the user before opening the pull request |
| `app.md` | `net: ["https://0snug0.github.io"]`, read globs `**/LICENSE*` and `**/package.json`, text no longer says "no network", version 0.3.0 |

- Status, in order: loading ("Checking the Hub…", does not hold back the checks), unreadable, retired, newer (folder version above the listed one), listed, not listed.
- Newer version of an in-repo entry reads "Merge it and the Hub picks it up overnight."
- A rule the app cannot run (no network to osv.dev, release age) is "not checked", never a warning.
- "Required": repository (`owner/name`), author, category. Screenshot links must be `https`. Errors show with `field.setError` on Submit and Command.
- Command copies `npx create-helenite --submit "<folder>" --repo … --author … --category … --screenshot …` with `copyText`.
- Submit calls `api.agent.ask`, then shows the sent line until the form changes; a failure says to copy the command instead.
- The Hub's address is one constant. View on the Hub opens the entry with the URL shape HELENITEEX-37's web export uses (`?id=<id>` on its entry page).

### `create-helenite --submit <dir>`

- New `submit.mjs` (add it to `files` in `package.json`), called from `bin.mjs` like `--adopt`. Flags: `--repo`, `--category`, `--author`, `--screenshot` (repeatable).
- Defaults: repo from the folder's `origin` remote, author from the repo's owner. A missing category lists the valid ones.
- Prints findings, the entry JSON and `https://github.com/0snug0/helenite-extras/new/main?filename=registry/<id>.json&value=…`.
- Already listed (per `index.json`): prints the `…/edit/main/registry/<id>.json` link and says to paste the JSON, since GitHub cannot prefill an edit.
- A fail: prints findings, no link, exit code 1. Offline: still works, and mentions the edit link.
- `vendor.mjs` puts the scanner in `vendor/`; in a checkout it is imported from `packages/registry`.

### Docs

`docs/dev/publishing.md`: replace "no directory yet" with submit, update and retire (`deprecated`), and drop the outdated claim that the packages are not on npm. Then run `node scripts/plugin-studio-docs.mjs`.

## How to check

- `test/publish.test.jsx` in Plugin Studio (fake `api.net.fetch`): each status, a fail disabling Submit, no project, the sent brief, Back and Forward over project and `edit=1`.
- Scaffolder test for `--submit`: a good folder (link decodes to the entry), a fail (exit 1, no link), already listed, and the packed package without the checkout.
- Same folder gives the same findings in the app and the command.
- `pnpm build && pnpm typecheck && pnpm test && pnpm check:size`, `node scripts/design-check.mjs packages/plugin-studio`.
- Screenshots at normal and narrow width, light and dark; `plugin_logs` for `plugin-studio`.
