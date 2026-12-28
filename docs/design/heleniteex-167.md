# Better docs search

Helenite Docs finds the right page when you type a question, a common word or a typo. **To approve it, move its ticket to Up next.**

## Why

Search needs every word you type to be on the page, spelled the same way (`templates/app-docs/src/docs/search.js`: "There is no typo tolerance"). I ran it over today's 85 pages:

| You type | You get today | You want |
| --- | --- | --- |
| dark mode | 1 result: Install and first run | Appearance |
| shortcut | 7 results, none is the page about them | Hotkeys |
| how do i stop the queue | 1 result: Queue settings | Work Queue › Start, pause or stop the queue |
| what is an initiative | 6 results, the overview is not one of them | Initiatives and tracks |
| permision | Nothing | Permissions |

The results also do not show why a row matched, and the arrow keys do not reach them from the box.

## What changes

- **Questions work.** Small words (how, do, what, is, the) are ignored when other words are left.
- **A page that has most of your words still shows**, under those that have them all.
- **Typos.** When nothing matches, a word of five letters or more may be one letter off.
- **Other names.** A page can list words people use for it, such as "dark mode" for Appearance.
- **Fewer repeats.** A page takes at most three rows.
- **Marks and keys.** The matched words are marked. Down goes from the box into the rows, and Enter in the box opens the first.

```mockup
title: “dark mode” finds Appearance, with the match marked and the first row ready for Enter
width: 900
height: 330
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 200px; } .pg { flex: 1 1 auto; min-width: 0; }
.search { margin-inline-start: auto; flex: 0 0 130px; min-width: 0; } .search.grow { flex: 1 1 auto; }
.hel-toolbar { flex-wrap: nowrap; } .hel-toolbar .hel-tabs { margin-bottom: 0; overflow: hidden; flex: 0 0 auto; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
mark { background: var(--text-highlight-bg); color: inherit; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar"><strong>Helenite Docs</strong><div class="hel-tabs" role="tablist"><button class="hel-tab">Start</button><button class="hel-tab is-active">Write</button><button class="hel-tab">Agents</button><button class="hel-tab">Ship</button><button class="hel-tab">Build</button></div><div class="search"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="dark mode" placeholder="Search docs" aria-label="Search docs"></div></div></div><div class="hel-page lay"><div class="nav"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Write</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item"><span class="hel-toc-text">User interface </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Editing and formatting </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Linking </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Files and folders </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Plugins and settings </span></button></li></ol></div></nav></div><section class="pg"><p class="count">3 results for “dark mode”</p><div class="hel-list-row has-sub is-active has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Appearance › Switch between light and dark</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">Set Base color scheme to one of: Adapt to system, <mark>Dark</mark> or Light.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Appearance</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">Appearance settings change how Helenite looks without touching your notes. You pick a light or <mark>dark</mark> base…</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Install and first run › Go through setup</div><div class="hel-list-row-meta">Start</div><div class="hel-list-row-sub">…Choose the Appearance (System, <mark>Dark</mark> or Light) and where new projects are created.</div></div></section></div>
```

```mockup
title: The same search in a narrow pane
width: 380
height: 400
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 200px; } .pg { flex: 1 1 auto; min-width: 0; }
.search { margin-inline-start: auto; flex: 0 0 130px; min-width: 0; } .search.grow { flex: 1 1 auto; }
.hel-toolbar { flex-wrap: nowrap; } .hel-toolbar .hel-tabs { margin-bottom: 0; overflow: hidden; flex: 0 0 auto; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
mark { background: var(--text-highlight-bg); color: inherit; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar"><button class="hel-button is-icon clickable-icon " aria-label="Contents" title="Contents" ><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span></button><div class="search grow"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="dark mode" placeholder="Search docs" aria-label="Search docs"></div></div></div><div class="hel-page"><section class="pg"><p class="count">3 results for “dark mode”</p><div class="hel-list-row has-sub is-active has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Appearance › Switch between light and dark</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">Set Base color scheme to one of: Adapt to system, <mark>Dark</mark> or Light.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Appearance</div><div class="hel-list-row-meta">Write</div><div class="hel-list-row-sub">Appearance settings change how Helenite looks without touching your notes. You pick a light or <mark>dark</mark> base…</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Install and first run › Go through setup</div><div class="hel-list-row-meta">Start</div><div class="hel-list-row-sub">…Choose the Appearance (System, <mark>Dark</mark> or Light) and where new projects are created.</div></div></section></div>
```

Look at the marked words and the highlighted first row. Everything else is the screen as it is.

## Decisions to lock

| Decision | Choice | Not chosen |
| --- | --- | --- |
| Where results show | In the page's place, as now, so Back works | A list that drops from the box |
| Other names | A `keywords` line at the top of a page, written by hand for about 20 pages | A search library, or a model that guesses |
| Typos | Only when nothing else matches | Always, which adds noise |
| Text under a row | Two lines, matches marked | One line, as now |
| Nothing found | "No pages match “xyz”. Try fewer words." | A blank page |

## Where it is built

All in this repository:

- Ranking: `search.js`, a function with no screen, in `packages/create-helenite/templates/app-docs/src/docs`. Every docs project made with `create-helenite` gets it too.
- Keywords: `frontmatter()` in `vite.mdx.mjs` already reads one-line values. `vite.docs.mjs` has to pass them on.
- Marks: `ui.omnibox` rows have `subMatches`. `ui.listRow` does not, so it gets the same option. This is a small addition to the design system.
- Two lines: `subLines` of `ui.listRow` exists.

## Not in the first version

- Searching your notes and the docs together.
- Answers written by a model.
