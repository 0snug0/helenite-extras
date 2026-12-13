# Community Hub: one registry for plugins, apps and themes

Approve the registry, its safety checks, the Community Hub and the new Publish page (HELENITEEX-33).

Today `catalog.json` is a short hand-written list: seven entries with a name, a description and an author. Nobody can see what an item asks for, whether it is maintained, or how to add one.

## 1. Engineering review

### What is there now

| Piece | Where | State |
| --- | --- | --- |
| Catalog and its rules | `catalog.json`, `scripts/catalog.mjs`, `test/catalog.test.mjs` | Hand-written. The app drops unknown fields, so adding data elsewhere breaks nothing |
| Plugin browser inside Helenite | **App repo**, `plugins/core-plugin-browser/src/` | Not in this repo, so no task here can change it |
| Plugin Studio | `packages/plugin-studio` | Has Create and Check. Cannot write files; it hands work to your agent |
| Web export of a vault app | `packages/helenite-site-app/src/web/web.js` | One source already runs as a vault app and as a web page |
| Code scanning | `packages/plugin-studio/src/check/` (lexer in `js.js`) | Reads code without running it |

### Approach

- **One file per entry**, `registry/<id>.json`. `catalog.json` is generated from those files and committed, in the same format as today. A test fails while it is stale.
- **One scanner**, `packages/registry`: plain modules with no Node or DOM calls, used by CI, Plugin Studio and `create-helenite`.
- **One published data file**, `index.json`: built by a GitHub Actions workflow (on merge and nightly) and served with the Hub from GitHub Pages. It is a build output, so it is never committed.
- **One Hub app**, `packages/community-hub`: a vault app in `Apps/Community Hub`, and the same source exported as the website.
- **No server, accounts, ratings or download counts.** Submitting is a pull request.

Rejected: a hosted service with a database (accounts, moderation and running costs for seven entries), and putting all metadata into `catalog.json` (merge conflicts, and it cannot hold scan results that change nightly).

### What an entry holds

| File | Written by | Fields |
| --- | --- | --- |
| `registry/<id>.json` | Author | `id`, `name`, `kind` (plugin, app, theme, design-system), `description`, `author`, `repo` **or** `path` + `files`, `categories`, `screenshots`, `deprecated` |
| `registry/maintainer.json` | Maintainer only (CODEOWNERS) | `verified: { id: version }`, `allowShadow: [ids]` |
| `index.json` | Scanner | Entry fields plus `version`, `released`, `license`, `minHelenite`, `badge`, `capabilities[] {id, detail, source: declared\|detected}`, `health {sizeBytes, dependencies, lastRelease, tests}`, `findings[] {level, rule, message, file}`, `changelog[]`, `files {name: sha256}` |

### Checks

**The scanner never installs, builds or runs submitted code.** It downloads release files and reads them. For items in this repo, the workflow builds them first.

| Level | Rules |
| --- | --- |
| **Fail** (blocks the pull request) | Bad entry or manifest; id mismatch; missing files; a file over 25 MB; a hard-coded secret; a plugin id starting `core-`, or matching an Obsidian community plugin without `allowShadow` |
| **Warn** (shown on the entry) | Uses something it did not declare (network, shell, files, `eval`); plugin with no `permissions` (full access); vulnerable dependency (asked of osv.dev from the lockfile; "not checked" without one); minified with no source repo; no license; no release in 12 months; over 2 MB |

Capabilities come from `manifest.json` `permissions` (plugins), `app.md` frontmatter `net`, `vault`, `secrets`, `connectors`, `permissions` (apps), and remote `url()` / `@import` (themes).

### Risks

| Risk | Handling |
| --- | --- |
| Detection is pattern matching and can be fooled | The Hub says "detected", never "safe". Plugins still show full trust |
| Helenite installs the **latest** release, which may be newer than the scanned one | The Hub shows the scanned version. Pinning installs to it needs an app change (follow-up) |
| A submission takes the id of a popular Obsidian plugin and replaces it in the browser | Fail rule above |
| A pull request from a stranger runs in CI | The registry check has read-only permissions and runs no submitted code |
| Author text shown in the Hub | Drawn as text only, never HTML; links must be `https` |
| Pages is not switched on for this repo | One manual step for you: Settings → Pages → Source: GitHub Actions |

> [!warning] Found while reading: installing from the catalog is broken today
> Helenite reads the catalog's files at `HEAD`, but built files are only in release tags. `catalog/plugins/helenite-kanban/dist/main.js` returns 404. The fix is in the app repo and is filed with the follow-up, not part of this work.

### Not in this work (app repo, filed as a follow-up)

The **Community plugins** window inside Helenite keeps its look. The follow-up fixes the 404, shows badge and warnings on each row, and installs the scanned version. Until then the Community Hub app is where you read an entry's details inside Helenite.

## 2. Design

New screens use existing parts: `toolbar`, `searchInput`, `segmented`, `dropdown`, `listRow`, `badge`, `card`, `table`, `keyValue`, `button`, `emptyState`, `errorState`, `loadingState`. **Missing from the design system: nothing.** The only new CSS is layout for the screenshot strip.

Badges: **Official** (lives in this repo), **Verified** (maintainer reviewed this exact version), **Community** (passed the automated checks). There is no score.

### Community Hub: browse

```mockup
title: Browse, normal width
width: 860
<div class="hel-page is-readable">
  <div class="hel-toolbar">
    <input class="hel-input hel-search" type="search" placeholder="Search the Hub">
    <div class="hel-segmented"><button class="hel-segment" aria-pressed="true">All</button><button class="hel-segment" aria-pressed="false">Plugins</button><button class="hel-segment" aria-pressed="false">Apps</button><button class="hel-segment" aria-pressed="false">Themes</button></div>
    <select class="hel-select dropdown"><option>Any category</option></select>
    <select class="hel-select dropdown"><option>Any badge</option></select>
  </div>
  <div class="hel-list-row has-sub has-chips" role="button" tabindex="0">
    <div class="hel-list-row-title">Kanban</div><span class="hel-badge is-success hel-list-row-status">Official</span><div class="hel-list-row-meta">v1.2.0</div>
    <div class="hel-list-row-sub">Markdown-backed Kanban boards.</div>
    <div class="hel-list-row-chips"><span class="hel-chip">Plugin</span><span class="hel-chip is-warning">Full access</span></div>
  </div>
  <div class="hel-list-row has-sub has-chips" role="button" tabindex="0">
    <div class="hel-list-row-title">Media</div><span class="hel-badge is-success hel-list-row-status">Official</span><div class="hel-list-row-meta">v0.4.0</div>
    <div class="hel-list-row-sub">Movies, TV and downloads in one app.</div>
    <div class="hel-list-row-chips"><span class="hel-chip">App</span><span class="hel-chip">Network</span><span class="hel-chip">Secrets</span><span class="hel-chip is-warning">1 warning</span></div>
  </div>
  <div class="hel-list-row has-sub has-chips" role="button" tabindex="0">
    <div class="hel-list-row-title">Reading Tracker with a very long name that has to be cut</div><span class="hel-badge is-default hel-list-row-status">Community</span><div class="hel-list-row-meta">v2.0.1</div>
    <div class="hel-list-row-sub">Track books from your notes.</div>
    <div class="hel-list-row-chips"><span class="hel-chip">App</span><span class="hel-chip">Reads notes</span></div>
  </div>
</div>
```

```mockup
title: Browse, narrow
width: 340
<div class="hel-page">
  <div class="hel-toolbar">
    <input class="hel-input hel-search" type="search" placeholder="Search the Hub">
    <div class="hel-segmented"><button class="hel-segment" aria-pressed="true">All</button><button class="hel-segment" aria-pressed="false">Plugins</button><button class="hel-segment" aria-pressed="false">Apps</button><button class="hel-segment" aria-pressed="false">Themes</button></div>
    <select class="hel-select dropdown"><option>Any category</option></select>
    <select class="hel-select dropdown"><option>Any badge</option></select>
  </div>
  <div class="hel-list-row has-sub has-chips">
    <div class="hel-list-row-title">Media</div><span class="hel-badge is-success hel-list-row-status">Official</span><div class="hel-list-row-meta">v0.4.0</div>
    <div class="hel-list-row-sub">Movies, TV and downloads in one app.</div>
    <div class="hel-list-row-chips"><span class="hel-chip">App</span><span class="hel-chip">Network</span><span class="hel-chip is-warning">1 warning</span></div>
  </div>
</div>
```

Empty and failed states replace the list; the toolbar stays.

```mockup
title: Nothing matches, and the list could not be loaded
width: 520
<div class="hel-page">
  <div class="hel-empty">No matching entries.</div>
  <div class="hel-error" role="alert"><span class="hel-error-text">The Hub's list could not be loaded.</span><button class="hel-button">Try again</button></div>
</div>
```

### Community Hub: one entry

Its own screen (`page=entry&id=media`), so Back and Forward walk it. No Back button is drawn.

```mockup
title: Entry, normal width
width: 860
<div class="hel-page is-readable">
  <div class="hel-toolbar">
    <h2 style="margin: 0">Media</h2><span class="hel-badge is-success">Official</span>
    <button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Open the source"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg></button>
    <button class="hel-button hel-button-icon clickable-icon" aria-label="Copy link"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></button>
  </div>
  <p>Home, Movies, TV and Settings in one app. By Helenite.</p>
  <div class="hel-callout"><span class="hel-callout-text">To install: in Helenite, open Community plugins, choose Apps and search “Media”.</span></div>
  <div style="display: flex; gap: var(--size-4-2); overflow-x: auto">
    <div style="flex: 0 0 240px; height: 140px; background: var(--background-modifier-hover); border-radius: var(--radius-m)"></div>
    <div style="flex: 0 0 240px; height: 140px; background: var(--background-modifier-hover); border-radius: var(--radius-m)"></div>
  </div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What it can do</div></div><div class="hel-card-body">
    <table class="hel-table"><thead><tr><th>Asks for</th><th>Detail</th><th>Found</th></tr></thead><tbody>
      <tr><td>Network</td><td>api.themoviedb.org, localhost:7878</td><td>Declared</td></tr>
      <tr><td>Secrets</td><td>RADARR_API_KEY</td><td>Declared</td></tr>
      <tr><td>Reads notes</td><td>50_Personal/**</td><td>Declared</td></tr>
    </tbody></table>
  </div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Checks</div></div><div class="hel-card-body">
    <div class="hel-list-row has-sub"><div class="hel-list-row-title">No license file</div><span class="hel-badge is-warning hel-list-row-status">Warning</span><div class="hel-list-row-sub">The repository has no license.</div></div>
  </div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Health</div></div><div class="hel-card-body">
    <dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Scanned version</dt><dd class="hel-kv-value">0.4.0</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Size</dt><dd class="hel-kv-value">212 KB</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Dependencies</dt><dd class="hel-kv-value">None known vulnerable</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Last release</dt><dd class="hel-kv-value">3 days ago</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">License</dt><dd class="hel-kv-value">None</dd></div>
    </dl>
  </div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Versions</div></div><div class="hel-card-body">
    <div class="hel-list-row has-sub"><div class="hel-list-row-title">0.4.0</div><div class="hel-list-row-meta">Dec 9</div><div class="hel-list-row-sub">Availability refresh runs on a schedule.</div></div>
  </div></div>
</div>
```

```mockup
title: Entry, narrow (no screenshots, no versions: those cards are left out)
width: 340
<div class="hel-page">
  <div class="hel-toolbar">
    <h2 style="margin: 0">Kanban</h2><span class="hel-badge is-success">Official</span>
    <button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Open the source"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg></button>
  </div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Full access: a plugin without declared permissions can read and change every file and use the network.</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Health</div></div><div class="hel-card-body">
    <dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Scanned version</dt><dd class="hel-kv-value">1.2.0</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Dependencies</dt><dd class="hel-kv-value">Not checked</dd></div>
    </dl>
  </div></div>
</div>
```

### Plugin Studio: Publish (a fifth tab)

One page to check a project, list it, and see where its listing stands. Route: `page=publish&project=<slug>`.

```mockup
title: Publish, normal width (not listed yet)
width: 760
<div class="hel-page is-readable">
  <div class="hel-toolbar is-sticky"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab">Check</button><button class="hel-tab is-active">Publish</button></div></div>
  <div class="hel-toolbar">
    <select class="hel-select dropdown"><option>Reading Tracker (vault app) · Apps/Reading Tracker</option></select>
    <button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button>
  </div>
  <div class="hel-callout is-warning"><span class="hel-callout-text">Not listed · Ready to submit, 1 warning</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Checks</div></div><div class="hel-card-body">
    <div class="hel-list-row has-sub"><div class="hel-list-row-title">No license file</div><span class="hel-badge is-warning hel-list-row-status">Warning</span><div class="hel-list-row-sub">Add a LICENSE file to the repository.</div></div>
  </div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body">
    <dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Reading Tracker</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Version</dt><dd class="hel-kv-value">2.0.1</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Reads notes</dd></div>
    </dl>
    <label class="hel-field">GitHub repository<input class="hel-input" placeholder="owner/name"></label>
    <label class="hel-field">Author<input class="hel-input" placeholder="Shown on the Hub"></label>
    <label class="hel-field">Category<select class="hel-select dropdown"><option>Productivity</option></select></label>
    <label class="hel-field">Screenshot links<input class="hel-input" placeholder="https://… (optional)"></label>
  </div></div>
  <div class="hel-toolbar">
    <button class="hel-button hel-toolbar-end"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Command</button>
    <button class="hel-button mod-cta"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>Submit</button>
  </div>
</div>
```

```mockup
title: Publish, narrow (listed, a new version waiting)
width: 340
<div class="hel-page">
  <div class="hel-toolbar"><div class="hel-tabs" role="tablist"><button class="hel-tab">Guides</button><button class="hel-tab">Examples</button><button class="hel-tab">Create</button><button class="hel-tab">Check</button><button class="hel-tab is-active">Publish</button></div></div>
  <div class="hel-toolbar">
    <select class="hel-select dropdown"><option>Reading Tracker (vault app)</option></select>
    <button class="hel-button hel-button-icon clickable-icon hel-toolbar-end" aria-label="Check again"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/></svg></button>
  </div>
  <div class="hel-callout"><span class="hel-callout-text">Listed at 2.0.1 · your folder is 2.1.0. Publish a GitHub release and the Hub picks it up overnight.</span></div>
  <div class="hel-toolbar">
    <button class="hel-button">View on the Hub</button>
    <button class="hel-button hel-toolbar-end">Edit listing</button>
  </div>
</div>
```

With no project: the same empty state as Check, with **Create a project**.

- **Submit** asks your agent to check the project and open the pull request.
- **Command** copies `npx create-helenite --submit "<folder>"`. It runs the same checks and prints a GitHub link that creates the entry file as a pull request.
- **Edit listing** shows the Listing card again; changing or retiring an entry (`deprecated`) is another pull request.

## Decisions to lock

| # | Decision | Why |
| --- | --- | --- |
| 1 | One file per entry, `catalog.json` generated | Existing Helenite keeps working unchanged |
| 2 | Submitting is a pull request; no server or accounts | Least to run |
| 3 | Website on GitHub Pages; you switch Pages on once | Free, from this repo |
| 4 | One Hub source for the vault app and the website | Built once |
| 5 | Badges Official, Verified, Community; findings listed, no score | A number hides what matters |
| 6 | Rows, not picture cards; two lines plus chips | Screenshots are optional and landscape |
| 7 | Publish is a fifth Plugin Studio tab; **Submit** is the primary button, with icon and word | No icon alone says "submit to the Hub" |
| 8 | Install stays in Helenite's Community plugins window; its changes are a follow-up in the app repo | That code is not in this repo |
| 9 | Apps from other repositories are listed, with manual install steps | Helenite cannot install them yet |

## 3. Tasks

| Task | What | Needs first |
| --- | --- | --- |
| HELENITEEX-35 | Registry files, index types, `catalog.json` generator and stale test | |
| HELENITEEX-36 | Scanner, `index.json` builder, pull request check | 35 |
| HELENITEEX-37 | Community Hub app, web export, Pages workflow | 35, 36 |
| HELENITEEX-38 | Publish tab, `create-helenite --submit`, publishing docs | 35, 36 |

37 and 38 run in parallel.

**Checking the whole thing:** `pnpm build && pnpm typecheck && pnpm test && pnpm check:size`; `node scripts/registry.mjs index` lists all seven entries; the Hub and Publish screens screenshotted at normal and narrow width, light and dark, empty and long text.

## Re-review: HELENITEEX-38 against what was built

You approved the fixes below; the Publish tab is built with them. HELENITEEX-35, 36 and 37 are built; HELENITEEX-38's design (`docs/design/heleniteex-38.md`) was approved before they existed. **Every fix goes into HELENITEEX-38.** No task is added or blocked, and the decisions locked above still hold. 38 was labelled "adds"; fixes 2 to 4 also change code that 35 and 37 built, and two lines of its approved screen.

| # | Conflict | Fix in HELENITEEX-38 |
| --- | --- | --- |
| 1 | The Hub's build (37) replaces screenshot links in `index.json` with its own copies. **Edit listing** would submit the copies, and the originals would be lost | The build also keeps the original links (`screenshotSources`); Edit listing uses those |
| 2 | 38 expects a list of categories. None exists, and none of the seven entries has one, so the Hub's category filter is empty | **Your choice: fixed list** (Productivity, Writing, Media, Developer tools, Appearance, Integrations) in `packages/registry`, checked like other fields, and set on the seven entries |
| 3 | 38 draws "Retired: replaced by Library." An entry can only say retired yes or no | Say what the Hub says: "Retired: its author no longer offers it." No new field |
| 4 | The Hub and Publish would word the same finding differently ("Failed" or "Fail", different titles) | Move the Hub's words into `packages/registry`; both use them. Publish says "Failed" |
| 5 | Publish cannot read Obsidian's plugin list, so it can say "Ready to submit" and the pull request check then fails on a taken id | The Hub's build publishes `community-ids.json` beside `index.json` (no new permission). An id already listed is not flagged. Unread means "not checked" |
| 6 | The check reads release files; 38 does not say which project files Publish reads, so the two can disagree (test files, unbuilt code) | One `releaseFiles` rule in `packages/registry`, used by Publish and the command. No built file: "Build the project first" |
| 7 | An entry in another repository fails the check with no GitHub release, which Publish never looks at | `--submit` looks for the latest release and its files, and fails with what is missing |
| 8 | The scanner fails an entry with no repository or author, so an empty form would read "1 check to fix" | Publish leaves the form's own fields out of the findings and marks them on the form |
| 9 | The registry only takes in-repo paths under `catalog/` and `templates/` | Only those are listed by folder; other projects in helenite-extras get the repository box |
| 10 | Editing from `index.json` alone drops fields the form has no box for (file list, extra categories, `deprecated`) | `--submit` starts from the listed entry file on GitHub and changes only what was given |
| 11 | 38 writes "View on the Hub" as `?id=` | Use the Hub's address, `?page=entry&id=<id>` |

The two lines that change on the Publish screen (retired wording, category choices), at normal and narrow width:

```mockup
title: Publish, normal width: retired, and the category list
width: 640
<div class="hel-page">
  <div class="hel-callout is-warning"><span class="hel-callout-text">Retired: its author no longer offers it.</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body">
    <div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Choose a category</option><option>Productivity</option><option>Writing</option><option>Media</option><option>Developer tools</option><option>Appearance</option><option>Integrations</option></select></div></div>
  </div></div>
</div>
```

```mockup
title: The same, narrow
width: 340
<div class="hel-page">
  <div class="hel-callout is-warning"><span class="hel-callout-text">Retired: its author no longer offers it.</span></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Listing</div></div><div class="hel-card-body">
    <div class="hel-field is-fill"><label class="hel-field-label">Category</label><div class="hel-field-control"><select class="hel-select dropdown"><option>Developer tools</option></select></div></div>
  </div></div>
</div>
```
