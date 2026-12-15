# Helenite Docs at the depth of Obsidian Help (HELENITEEX-55)

This is the plan for the docs rewrite: what is missing today, the new outline, and how the reader gains search, an "On this page" outline and backlinks. Please approve the outline and the four screens below before any page is written.

## Why

The docs are 29 pages and about 3,500 words, roughly 120 words a page. Most pages say what a feature is and stop. Obsidian Help walks a new user from install to a linked vault, documents every core plugin and setting, and lets the reader search, jump within a page and see what links to it. Helenite's reader has none of those three, and about half of Helenite's features have no page at all.

## What is missing today (the audit)

Checked against the app's 36 built-in plugins, its Settings tabs and its registered views.

| Area | Today | Missing or thin |
| --- | --- | --- |
| Getting started | Nothing. "Why Helenite" sits on the Write overview | Install, first run, create a vault, first note, first link, first agent session |
| User interface | Half of `write/files` | Tabs, splits, sidebars, windows, New tab page, command palette, quick switcher, address bar, hotkeys, appearance |
| Editing | `write/markdown`, 100 words | Live Preview, Source and Reading modes; callouts, footnotes, math, tasks, highlights, comments, tables; embeds |
| Linking | Nothing | Wikilinks, heading links, aliases, tags, and what is not there (backlinks pane, graph) |
| Files | `write/files`, 66 words | File explorer tasks, Latest files, Data files (JSON, YAML, TOML, XML), attachments, Templates and Daily notes |
| Plugins and settings | Nothing | A page per Settings tab, the list of built-in plugins, community plugins and Obsidian compatibility |
| Agents | 8 pages, 56 to 149 words each | Terminal, the six harnesses one by one, chat providers, the inbox, permissions, setup, triggers |
| Shipping | 8 pages; `ship/git` is 35 words | Ticket writing, initiatives and tracks, review and merge, queue settings, remote queue, browser settings, docs blocks |
| Building | 7 pages; only `build/publish` has depth | Manifest and `api` reference, jobs and secrets, plugins, themes, Plugin Studio, design check, Community Hub |
| Troubleshooting | Nothing | Problems by symptom, logs and feedback, what Obsidian has that Helenite does not |
| Reader | Tabs, page list, Previous and Next | Search, "On this page", backlinks, links to a heading |

## The new outline

Five tabs, 81 pages. A page that exists keeps its path, so old links and embeds still open. `ship/local` moves to `agents/local`, with a redirect. **New** pages are marked; the rest are rewritten in depth.

**Get started** (narrow name "Start")

- *Get started*: `start/index` What Helenite is (new) · `start/install` Install and first run (new) · `start/vault` Create or open a vault (new) · `start/first-note` Write your first note (new) · `start/link-notes` Link notes (new) · `start/first-agent` Start an agent session (new) · `start/import` Bring your Obsidian vault (new) · `start/next` Where to go next (new)
- *Help*: `help/troubleshooting` Problems by symptom (new) · `help/logs` Logs and sending feedback (new) · `help/obsidian` Coming from Obsidian: what works, what is not there (new)

**Write**

- *User interface*: `write/index` Overview · `write/workspace` Tabs, splits, sidebars and windows (new) · `write/command-palette` (new) · `write/quick-switcher` Quick switcher and address bar (new) · `write/hotkeys` (new) · `write/appearance` Themes, snippets, logo (new) · `write/vaults`
- *Editing and formatting*: `write/editor` Live Preview, Source and Reading (new) · `write/markdown` Basic formatting · `write/formatting` Callouts, footnotes, math, tasks, tables (new) · `write/properties` · `write/embeds` Embed notes, images and apps (new) · `write/blocks` Special code blocks (new)
- *Linking*: `write/links` Links, headings and aliases (new) · `write/tags` (new)
- *Files and folders*: `write/files` File explorer · `write/latest-files` (new) · `write/data-files` (new) · `write/attachments` (new) · `write/templates` Templates and Daily notes (new) · `write/import`
- *Plugins and settings*: `write/settings` Every Settings tab (new) · `write/core-plugins` Every built-in plugin, with its page (new) · `write/community-plugins` (new)

**Agents**

- *Sessions*: `agents/index` · `agents/chat` · `agents/harness` Claude Code, Codex, Antigravity, OpenCode, Gemini CLI, Shell · `agents/terminal` (new) · `agents/providers` Chat without the Claude CLI (new) · `agents/session-notes`
- *Working with an agent*: `agents/ask` · `agents/inbox` (new) · `agents/ide` · `agents/permissions` (new) · `agents/setup` Agent tools setup (new)
- *Agents that run themselves*: `agents/reusable` · `agents/triggers` Schedules, file events, ticket status (new) · `agents/subagents`
- *Models*: `agents/local` Local models and their log (moved from `ship/local`)

**Plan and ship** (narrow name "Ship")

- *Work queue*: `ship/index` · `ship/queue` Lanes and the board · `ship/queue-tickets` Write and order tickets (new) · `ship/queue-initiatives` Initiatives and tracks (new) · `ship/queue-review` Test, review and merge (new) · `ship/queue-remote` From another device (new) · `ship/queue-settings` (new)
- *Design and review*: `ship/docs` · `ship/doc-blocks` Wireframe, concept and mockup (new)
- *Tools*: `ship/browser` · `ship/browser-settings` Cookies, passwords, extensions, agent access (new) · `ship/git` · `ship/accounts` · `ship/usage`

**Build**

- *Apps*: `build/index` · `build/vibe` · `build/create` Every create-helenite template · `build/apps` · `build/app-manifest` Reference (new) · `build/app-api` Reference (new) · `build/connectors` Each connector · `build/app-jobs` Jobs and secrets (new)
- *Plugins and themes*: `build/plugins` (new) · `build/plugin-api` Reference (new) · `build/themes` (new) · `build/plugin-studio` (new) · `build/design-system` · `build/design-check` (new)
- *Share*: `build/publish` Addresses · `build/publish-access` People, sign-in, custom domains (new) · `build/community-hub` (new) · `build/mobile` Published apps on a phone (new)

Every feature page has the same six parts, in this order: what it is, how to open it, how to do each task, its settings, its limits, related pages. A page about a screen has at least one screenshot.

## What changes in the reader

Two screens change: the page, and a new search results screen. Each is drawn at normal and narrow width with the parts the reader already uses.

### The page, wide

```mockup
title: A page at 1100px: search in the toolbar, "On this page" at the right, "Linked from" at the foot
width: 1100
height: 620
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 220px; } .out { flex: 0 0 180px; } .pg { flex: 1 1 auto; min-width: 0; }
.end { margin-inline-start: auto; flex: 0 1 220px; }
.pager { display: flex; justify-content: space-between; gap: var(--size-4-2); margin-block: var(--size-4-4); }
.desc { color: var(--text-muted); margin-top: 0; }
</style>
<div class="hel-toolbar is-sticky" role="toolbar">
  <div class="hel-tabs" role="tablist">
    <button class="hel-tab">Get started</button><button class="hel-tab is-active" aria-selected="true">Write</button><button class="hel-tab">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build</button>
  </div>
  <div class="end"><div class="search-input-container"><input type="search" class="hel-input hel-search" placeholder="Search docs" aria-label="Search docs"></div></div>
</div>
<div class="hel-page lay">
  <div class="nav"><nav class="hel-toc is-panel"><div class="hel-toc-panel">
    <div class="hel-toc-head"><button class="hel-toc-toggle" type="button"><span class="hel-toc-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">Write</span></button></div>
    <ol class="hel-toc-list">
      <li><button class="hel-toc-item"><span class="hel-toc-text">User interface</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Editing and formatting</span></button></li>
      <li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Live Preview, Source and Reading</span></button></li>
      <li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Basic formatting</span></button></li>
      <li><button class="hel-toc-item is-active" style="--hel-toc-depth:1"><span class="hel-toc-text">Callouts, footnotes, math, tasks</span></button></li>
      <li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Properties</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Linking</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Files and folders</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Plugins and settings</span></button></li>
    </ol></div></nav></div>
  <article class="pg">
    <div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Callouts, footnotes, math, tasks</div></div>
      <div class="hel-card-body">
        <p class="desc">Formatting beyond the basics, with what each looks like.</p>
        <h2>Callouts</h2>
        <p>A callout is a quoted block with a type on its first line. Type <code>&gt; [!note]</code>, then write the text on the lines under it.</p>
        <h3>Fold a callout</h3>
        <p>Add <code>-</code> after the type to start it folded, or <code>+</code> to start it open.</p>
        <h2>Footnotes</h2>
        <p>Write <code>[^1]</code> where the mark goes and <code>[^1]: the note</code> anywhere below.</p>
      </div></div>
    <div class="pager">
      <button class="hel-button"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg></span><span class="hel-button-text">Previous: Basic formatting</span></button>
      <button class="hel-button"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span><span class="hel-button-text">Next: Properties</span></button>
    </div>
    <div class="hel-list-group">
      <div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Linked from</span><span class="hel-list-group-count">3</span></div>
      <div class="hel-list-group-body">
        <div class="hel-list-row" role="button" tabindex="0"><div class="hel-list-row-title">Basic formatting</div><div class="hel-list-row-meta">Write</div></div>
        <div class="hel-list-row" role="button" tabindex="0"><div class="hel-list-row-title">Write your first note</div><div class="hel-list-row-meta">Get started</div></div>
        <div class="hel-list-row" role="button" tabindex="0"><div class="hel-list-row-title">Interactive design docs</div><div class="hel-list-row-meta">Plan and ship</div></div>
      </div>
    </div>
  </article>
  <div class="out"><nav class="hel-toc is-panel"><div class="hel-toc-panel">
    <div class="hel-toc-head"><span class="hel-toc-title">On this page</span></div>
    <ol class="hel-toc-list">
      <li><button class="hel-toc-item is-active"><span class="hel-toc-text">Callouts</span></button></li>
      <li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Fold a callout</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Footnotes</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Math</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Tasks</span></button></li>
    </ol></div></nav></div>
</div>
```

Look at the three new things: the search box at the right end of the toolbar, the "On this page" column that marks the heading you are reading, and "Linked from" under Previous and Next (drawn open here; it starts folded).

### The page, narrow

```mockup
title: The same page at 380px. Click the search icon.
width: 380
height: 600
<style>
.end { margin-inline-start: auto; } .fill { flex: 1 1 auto; min-width: 0; }
.stack { display: grid; gap: var(--size-4-2); margin-bottom: var(--size-4-3); }
.pager { display: grid; gap: var(--size-4-2); margin-block: var(--size-4-4); }
.desc { color: var(--text-muted); margin-top: 0; }
</style>
<div class="hel-toolbar is-sticky" role="toolbar">
  <div id="strip" class="hel-tabs" role="tablist">
    <button class="hel-tab">Start</button><button class="hel-tab is-active" aria-selected="true">Write</button><button class="hel-tab">Agents</button><button class="hel-tab">Ship</button><button class="hel-tab">Build</button>
  </div>
  <div id="box" class="fill" hidden><div class="search-input-container"><input type="search" class="hel-input hel-search" placeholder="Search docs" aria-label="Search docs"></div></div>
  <button id="find" class="hel-button is-icon clickable-icon end" aria-label="Search docs" title="Search docs"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span></button>
  <button id="shut" class="hel-button is-icon clickable-icon" aria-label="Close search" title="Close search" hidden><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></span></button>
</div>
<div class="hel-page">
  <div class="stack">
    <nav class="hel-toc is-panel is-collapsed"><div class="hel-toc-panel"><div class="hel-toc-head"><button class="hel-toc-toggle" type="button" aria-expanded="false"><span class="hel-toc-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">Contents</span></button></div></div></nav>
    <nav class="hel-toc is-panel is-collapsed"><div class="hel-toc-panel"><div class="hel-toc-head"><button class="hel-toc-toggle" type="button" aria-expanded="false"><span class="hel-toc-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">On this page</span></button></div></div></nav>
  </div>
  <div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Callouts, footnotes, math, tasks</div></div>
    <div class="hel-card-body">
      <p class="desc">Formatting beyond the basics, with what each looks like.</p>
      <h2>Callouts</h2>
      <p>A callout is a quoted block with a type on its first line. Type <code>&gt; [!note]</code>, then write the text on the lines under it.</p>
    </div></div>
  <div class="pager">
    <button class="hel-button"><span class="hel-button-text">Previous: Basic formatting</span></button>
    <button class="hel-button"><span class="hel-button-text">Next: Properties</span></button>
  </div>
  <div class="hel-list-group is-collapsed">
    <div class="hel-list-group-header" role="button" tabindex="0" aria-expanded="false"><span class="hel-list-group-chevron is-collapsed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Linked from</span><span class="hel-list-group-count">3</span></div>
  </div>
</div>
<script>
const set = (on) => { strip.hidden = on; find.hidden = on; box.hidden = !on; shut.hidden = !on; if (on) box.querySelector('input').focus(); };
find.addEventListener('click', () => set(true));
shut.addEventListener('click', () => set(false));
</script>
```

Search is one icon at the end of the tab row; it swaps the tabs for the box. "On this page" is a second folded panel under Contents, used at every width under 1040px.

### Search results

```mockup
title: Search results at 800px: they take the page's place, the tab row and contents stay
width: 800
height: 400
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 220px; } .pg { flex: 1 1 auto; min-width: 0; }
.end { margin-inline-start: auto; flex: 0 1 220px; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar">
  <div class="hel-tabs" role="tablist">
    <button class="hel-tab">Get started</button><button class="hel-tab">Write</button><button class="hel-tab">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build</button>
  </div>
  <div class="end"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="callout" aria-label="Search docs"></div></div>
</div>
<div class="hel-page lay">
  <div class="nav"><nav class="hel-toc is-panel"><div class="hel-toc-panel">
    <div class="hel-toc-head"><button class="hel-toc-toggle" type="button"><span class="hel-toc-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">Write</span></button></div>
    <ol class="hel-toc-list">
      <li><button class="hel-toc-item"><span class="hel-toc-text">User interface</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Editing and formatting</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Linking</span></button></li>
      <li><button class="hel-toc-item"><span class="hel-toc-text">Files and folders</span></button></li>
    </ol></div></nav></div>
  <section class="pg" aria-label="Search results">
    <p class="count">4 results for “callout”</p>
    <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Callouts, footnotes, math, tasks › Callouts</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">A callout is a quoted block with a type on its first line. Type &gt; [!note], then write the text…</div></div>
    <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Callouts, footnotes, math, tasks › Fold a callout</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">Add - after the type to start it folded, or + to start it open.</div></div>
    <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Interactive design docs › Point at one thing</div><div class="hel-list-row-meta">Ship</div><div class="hel-list-row-sub">…use a callout for the one thing the reader must not miss.</div></div>
    <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Coming from Obsidian</div><div class="hel-list-row-meta">Start</div><div class="hel-list-row-sub">Callout types and folding work as they do in Obsidian.</div></div>
  </section>
</div>
```

Each row is one section of a page: page title and heading, the tab at the right, one line of the text around the match. A click opens the page at that heading, and the tab's Back button returns to the results.

```mockup
title: Search at 380px, and with nothing found
width: 380
height: 330
<style>
.fill { flex: 1 1 auto; min-width: 0; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
.gap { margin-top: var(--size-4-4); border-top: 1px dashed var(--background-modifier-border); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar">
  <div class="fill"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="callout" aria-label="Search docs"></div></div>
  <button class="hel-button is-icon clickable-icon" aria-label="Close search" title="Close search"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></span></button>
</div>
<div class="hel-page">
  <p class="count">4 results for “callout”</p>
  <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Callouts, footnotes, math, tasks › Callouts</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">A callout is a quoted block with a type on its first line. Type &gt; [!note]…</div></div>
  <div class="hel-list-row has-sub" role="button" tabindex="0"><div class="hel-list-row-title">Coming from Obsidian</div><div class="hel-list-row-meta">Start</div><div class="hel-list-row-sub">Callout types and folding work as they do in Obsidian.</div></div>
</div>
<div class="hel-page gap">
  <div class="hel-empty">No pages match “kanbann”.</div>
</div>
```

Narrow results drop the contents panels, so the list starts right under the box. Under the dashed line is what an empty search shows.

## Decisions

All of these are my call; none came from you. Change any of them.

| Decision | Picked | Instead of | Cost |
| --- | --- | --- | --- |
| Tabs | Five: Get started, Write, Agents, Plan and ship, Build. Troubleshooting is the Help group of Get started | A sixth Help tab | Help is one click deeper. Six tabs do not fit a 320px pane on one line |
| Paths | Existing pages keep their paths. A moved page gets a `redirects` entry in `docs.json` (Mintlify's own key) | Renaming folders to match groups | Folder names (`write/`) are broader than their group names |
| Search placement | A search box at the right end of the tab row. Under 480px, a `search` icon button there that swaps the tabs for the box, with an `x` to close | A box in the contents column | The tab row gives up about 220px when wide |
| Search results | A screen of its own in place of the page (`{ q }` in the route), so Back and Forward walk it | A dropdown under the box (`ui.omnibox`) | No results while a page stays in view. A dropdown is clipped by a narrow app frame |
| Result row | One section per row: "Page › Heading" on one line, cut with an ellipsis; one line of text around the match; the tab's short name at the right. At most 30 rows | One row per page | Long pages can fill several rows |
| Search engine | A small scorer in the renderer (title, then heading, then text; every word must match; word starts match) over an index made at build time | A search library | No typo tolerance. No new dependency for scaffolded docs sites |
| Empty search | `ui.emptyState`: "No pages match “…”." An empty box shows the page you were on | A list of suggestions | None |
| "On this page" | `ui.toc` listing the page's `h2` and `h3`. A column at the right from 1040px; under that, a folded panel under Contents. The heading being read is marked as you scroll | The `ticks` variant between 760 and 1040px | Under 1040px it takes one more line above the page. Ticks need hover |
| Outline when short | Not drawn for a page with fewer than two headings | An empty panel | None |
| Heading links | A click on an outline entry, a `#heading` link or a link to `/page#heading` scrolls there and is a step in the tab's history (`{ page, at }`) | Scrolling with no history step | More Back presses after a lot of jumping |
| Backlinks | "Linked from" with a count, a folded `ui.listGroup` of `ui.listRow`s under Previous and Next: page title, tab at the right. Not drawn when nothing links to the page | In the right column; open by default | One click to see them |
| Broken links | The build warns for a link to a page or heading that is not there, and a test fails on one in `docs/site` | Finding them by hand | None |
| API reference | Hand-written reference pages in Build (manifest, app `api`, plugin API) that link to `docs/dev` for the long form | Generating pages from the type files | They can drift; the test for broken links does not catch that |
| Screenshots | Taken from the running app in the dark theme (changed from light on 2026-12-14: taken from the vault as it was), single views only, 1200px wide at most, under 120 KB each, in `docs/site/images/<tab>/`. Five are in; the dialogs, menus and Settings pages are a follow-up ticket | Light and dark pairs | Screenshots do not follow a dark theme. They are built into `view.js`, which grows to about 6 MB |
| Features that are not there | Graph, backlinks pane, Canvas, Sync and saved workspaces get no page. `help/obsidian` lists them as not in Helenite | Leaving them unsaid | None |
| Unproven features | A page is written only after the feature is tried in the running app. What cannot be shown working goes under Limits or is left out | Writing from the code | Some outlined pages may end shorter, or merge into a neighbour |

## Parts used

Already used by the reader: `ui.toolbar`, `ui.tabs`, `ui.toc`, `ui.card`, `ui.button`, `ui.emptyState`. Newly used: `ui.searchInput`, `ui.listRow`, `ui.listGroup`, and a second `ui.toc` for the outline. Icon buttons carry an `aria-label`, which the app frame shows as the tooltip.

One thing is lacking: `ui.listRow` cannot mark the matched words in its second line. The first version shows the text plain; marking is not added to the design system here.

## Not doing

- Translations, a graph of the docs, and typo-tolerant search.
- Changes to `docs/dev` and `docs/design-system`, beyond links into them.
- Dark-theme screenshots.

## For the build

One ticket, in this order. Commit after each step.

1. **Index at build time.** `vite.docs.mjs` adds to each page of `docs:site` its `headings` (`{ id, text, level }` for `h2` and `h3`), its `sections` (heading id and plain text, for search) and `linkedFrom`, and reads `redirects` from `docs.json`. The text work goes in a new `vite.docs-index.mjs` so both files stay under 500 lines. A link to a missing page or heading is a build warning.
2. **Renderer**, in `packages/create-helenite/templates/app-docs/src/docs/`:
   - `nav.js`: `linkTarget` keeps the `#heading` of a page link (`{ kind: "page", page, at }`), `resolvePage` follows redirects.
   - `components.jsx`: `h2` and `h3` get the build's ids.
   - `search.js` (new, no DOM): the scorer and the one-line excerpt.
   - `Search.jsx` (new): the box in the toolbar, the narrow icon swap, the results screen.
   - `Outline.jsx` (new): "On this page" and the heading in view. `Backlinks.jsx` (new): "Linked from".
   - `Docs.jsx`: the route (`{ page, at }`, `{ q }`), the 1040px column, `/` focuses the search box when no field has focus. `scroll.js`: scroll to a heading under the sticky toolbar. `docs.css`: layout only, theme variables only.
   - The 1040px line is a fourth format (`xwide`) passed to `useFormat` by `src/App.jsx` of the template and of `packages/helenite-docs-app`. A project scaffolded earlier keeps the folded outline at every width.
   - New links (results, backlinks) carry `data-href` as `Pager.jsx` does, for the web export.
3. **Outline.** Rewrite `docs/site/docs.json` to the outline above, with `redirects` for `ship/local`. Add each new page as frontmatter and its six headings, so navigation, Previous and Next and the tests run before the words exist.
4. **Pages**, one tab at a time: Get started, Write, Agents, Plan and ship, Build, then Help. For each page, try the feature in the running app, write the six parts, take the screenshot with `view_screenshot`, and link related pages. Source material: the app repository's `docs/browser.md`, `docs/compat/MATRIX.md`, `docs/superpowers/specs/` and `extras/docs/dev/`.
5. **Around it.** `packages/helenite-docs-app/app.md` (five tabs, version 0.3.0) and `README.md`; the template's sample `content/` gains a heading link and a cross-link so a new docs site shows the features.

Checks:

- Tests in `packages/helenite-docs-app/test`: headings, sections and `linkedFrom` from the build; the scorer; a search routes to `{ q }`, a result opens `{ page, at }` and Back returns; the outline lists a page's headings and is absent under two; "Linked from" is absent with no links; a redirect opens the moved page; Next still walks all 81 pages; no broken link in `docs/site`.
- `pnpm --filter @helenite/helenite-docs-app test`, `pnpm test`, `pnpm check:size`, and `node scripts/design-check.mjs "Apps/Helenite Docs"`.
- `view_screenshot` of the page and of search results at 1100px, 800px and 380px, light and dark, with a long page title and an empty search. Walk Back and Forward through a page, a heading jump and a search. Report `plugin_logs` for `helenite-docs`.
- Done when every row of the audit table has its pages, and each page has its six parts.
