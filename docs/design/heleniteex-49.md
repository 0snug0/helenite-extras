# Helenite Docs and Site redesign (HELENITEEX-49)

One design for the customer docs (a real docs-site layout and fuller content) and the website (a marketing site with product demos and the community library). You approved designs in advance on 13 December (ticket description), so building starts without a review. Where there was a real alternative, both are built for you to compare.

Both halves land together in one pull request. All tasks run on Fable 5.2, as asked.

# 1. Engineering review

## What is there now

| Piece | Today |
| --- | --- |
| Docs words | `docs/site`: Mintlify `docs.json` and 29 `.mdx` pages, about 690 lines, many of them stubs, no images |
| Docs renderer | `packages/create-helenite/templates/app-docs` (about 480 lines), used in place by `packages/helenite-docs-app` |
| Docs layout | Section tabs, a contents column from 760px, one page card, Previous and Next. No search, breadcrumbs, on-page contents or heading links |
| Site | `packages/helenite-site-app`: three short pages, hero, feature cards, FAQ. Static web export with `build:web` |

## Already built: the community library

The ticket text predates it. The registry, the Community Hub (app and website), scanned permissions and checks, Plugin Studio's Publish page and `create-helenite --submit` are all merged (HELENITEEX-33). So the work is the gaps only:

| Asked for | Gap to close |
| --- | --- |
| Library on the site | Site has no way in. The site export includes the Hub's export under `/library/` |
| Security and health | Missing: supported Helenite range against current, open issues, last commit, built-from-source |
| One-step submission | `--submit` only prints a link. It gains opening the pull request with `gh`, and templates gain `npm run submit` |
| Tools work end to end | No test takes each template from scaffold to submission |

The central repository stays `registry/` here, the maintainer reviews, entries keep pointing at the author's releases, and in-app install keeps reading `catalog.json`.

## Approach: extend our own renderer

Keep `app-docs` and the Mintlify format, and add what is missing to it.

| Option | For | Against |
| --- | --- | --- |
| **Extend `app-docs`** (chosen) | Runs as a Helenite app in the sandbox, with Back and Forward, note embeds and theme. Every scaffolded docs project gains the features. `mint dev` still previews the words | We write search and on-page contents ourselves |
| Starlight (built too, for comparison only) | Search and layout come built in | They build a multi-page website, not a vault app: no `api.view.page`, no embeds, their own theme, and a second renderer for the same words |
| Hosted Mintlify | Least code | Needs the network, not an app, not our design system |

## How the new pieces work

- **Search**: `vite.docs.mjs` builds an index (title, headings, plain text) into `view.js`. A pure function ranks title, then heading, then text. The box is `ui.omnibox`. No network.
- **Comparison builds**: layout and look variants are a route parameter (`layout=b`, `look=b`) with a toggle button; the Starlight build is a separate web-only package. Both go once you pick.
- **Signals**: computed by the nightly Hub scan and the pull request check, never typed by an author. Badges and rows, no single score, so the reason is visible.
- **Submit**: asks before opening anything; tests use a fake `gh`. No real submission is made by the build.
- **Headings**: the build lists each page's `##` and `###` headings and their ids. The route becomes `{ page, section }`, so a heading jump is a step in Back and Forward.
- **Sidebar**: `docs.json` nested groups become collapsible groups in `ui.toc`.
- **Demos**: one new package, `packages/demos`, used by both the docs (`<Demo>`) and the site.
- **Docs on the web**: `helenite-docs-app` gains `build:web`, and the site export copies it to `/docs/` when it has been built.

## Risks

| Risk | What we do |
| --- | --- |
| Screenshots are inlined into `view.js`, which grows | WebP, 150 KB each, 6 MB in all, checked by the content task |
| A screenshot leaks personal notes | Only a sample vault is ever captured |
| Content claims features that are not there | Every claim is checked in code. The audit already found `ship/git.mdx` wrong |
| New `ui.*` parts are not yet in the app's `helenite` types | Apps bundle the kit, so docs work at once. The app repo regenerates the types later |
| Template change affects new docs projects | The scaffold test builds a fresh project |
| The Starlight comparison adds Astro to the lockfile | Own package, left out of `pnpm build`, removed if not picked |
| GitHub's rate limit on the new signals | Cached in the nightly scan; a miss shows "Not checked" |
| Videos need Playwright | The recorder is run by hand, not in CI, and its output is not committed |

## The split

Seven tasks by folder: design-system parts, demos, docs renderer, Starlight comparison, docs words, community library, site.

# 2. Design

## Docs page

Three columns when wide: contents, page, on this page. Narrower, the right column shrinks to ticks, then to a folded panel.

```mockup
title: Docs page, wide (1200)
width: 1200
height: 640
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">Helenite Docs</span><div class="hel-tabs" role="tablist"><button class="hel-tab">Start</button><button class="hel-tab">Write</button><button class="hel-tab is-active">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build apps</button><button class="hel-tab">Reference</button></div><span class="end"><div class="hel-omnibox find" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></span></div><div class="cols"><div class="side"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Agents</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Sessions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Chat</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Harness</span></button></li><li><button class="hel-toc-item is-active" style="--hel-toc-depth:1"><span class="hel-toc-text">Reusable agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">In the note</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Session notes</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Questions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Beyond the desk</span></button></li></ol></div></nav></div><div class="main"><div class="crumbs" aria-label="Breadcrumbs"><span>Agents</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span>Sessions</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span style="color:var(--text-normal);overflow:hidden;text-overflow:ellipsis">Reusable agents and the Agent manager</span></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Reusable agents and the Agent manager</div></div><div class="hel-card-body"><p class="muted">Save an agent with what starts it and what it may do.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Scheduled agents run while Helenite is open. A missed run happens once when it reopens.</div></div><h2>Create one</h2><div class="shot">screenshot: Agent manager (Frame with caption)</div><h2>Triggers</h2><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">agent.md</span><button class="hel-button clickable-icon" title="Copy code" aria-label="Copy code"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><pre class="hel-code-block">trigger: schedule&#10;every: weekday 09:00</pre></div><div class="hel-column-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Session notes</div></div><div class="hel-card-body">The note beside each chat.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Subagents</div></div><div class="hel-card-body">Hand work off, read results in one inbox.</div></div></div></div></div><div class="pager"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 19-7-7 7-7M19 12H5"/></svg>Ask</button><button class="hel-button">Subagents and the inbox<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div><div class="otp"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">On this page</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item is-active" style="--hel-toc-depth:0"><span class="hel-toc-text">Create one</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Triggers</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Permissions</span></button></li></ol></div></nav></div></div>
```

```mockup
title: Docs page, medium (900): On this page becomes ticks
width: 900
height: 640
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">Helenite Docs</span><div class="grow" style="overflow:auto"><div class="hel-tabs" role="tablist"><button class="hel-tab">Start</button><button class="hel-tab">Write</button><button class="hel-tab is-active">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build apps</button><button class="hel-tab">Reference</button></div></div><div class="hel-omnibox find" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></div><div class="cols"><div class="side"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Agents</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Sessions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Chat</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Harness</span></button></li><li><button class="hel-toc-item is-active" style="--hel-toc-depth:1"><span class="hel-toc-text">Reusable agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">In the note</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Session notes</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><span class="hel-toc-text">Questions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Beyond the desk</span></button></li></ol></div></nav></div><div class="main"><div class="crumbs" aria-label="Breadcrumbs"><span>Agents</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span>Sessions</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span style="color:var(--text-normal);overflow:hidden;text-overflow:ellipsis">Reusable agents and the Agent manager</span></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Reusable agents and the Agent manager</div></div><div class="hel-card-body"><p class="muted">Save an agent with what starts it and what it may do.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Scheduled agents run while Helenite is open. A missed run happens once when it reopens.</div></div><h2>Create one</h2><div class="shot">screenshot: Agent manager (Frame with caption)</div><h2>Triggers</h2><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">agent.md</span><button class="hel-button clickable-icon" title="Copy code" aria-label="Copy code"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><pre class="hel-code-block">trigger: schedule&#10;every: weekday 09:00</pre></div><div class="hel-column-grid" style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Session notes</div></div><div class="hel-card-body">The note beside each chat.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Subagents</div></div><div class="hel-card-body">Hand work off, read results in one inbox.</div></div></div></div></div><div class="pager"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 19-7-7 7-7M19 12H5"/></svg>Ask</button><button class="hel-button">Subagents and the inbox<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div><div class="hel-toc is-ticks" title="On this page"><div class="hel-toc-ticks" style="display:flex;flex-direction:column;gap:6px"><span class="hel-toc-tick is-active"></span><span class="hel-toc-tick"></span><span class="hel-toc-tick"></span></div></div></div>
```

```mockup
title: Docs page, narrow (400)
width: 400
height: 720
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><button class="hel-button clickable-icon" title="Contents" aria-label="Contents"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="grow"><div class="hel-omnibox grow" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></div></div><div class="cols" style="display:block"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>On this page</button><div class="main"><div class="crumbs" aria-label="Breadcrumbs"><span>Agents</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span>Sessions</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span style="color:var(--text-normal);overflow:hidden;text-overflow:ellipsis">Reusable agents and the Agent manager</span></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Reusable agents and the Agent manager</div></div><div class="hel-card-body"><p class="muted">Save an agent with what starts it and what it may do.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Scheduled agents run while Helenite is open. A missed run happens once when it reopens.</div></div><h2>Create one</h2><div class="shot">screenshot: Agent manager (Frame with caption)</div><h2>Triggers</h2><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">agent.md</span><button class="hel-button clickable-icon" title="Copy code" aria-label="Copy code"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><pre class="hel-code-block">trigger: schedule&#10;every: weekday 09:00</pre></div><div class="hel-column-grid" style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Session notes</div></div><div class="hel-card-body">The note beside each chat.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Subagents</div></div><div class="hel-card-body">Hand work off, read results in one inbox.</div></div></div></div></div><div class="pager"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 19-7-7 7-7M19 12H5"/></svg>Ask</button><button class="hel-button">Subagents and the inbox<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div></div>
```

The menu button opens the whole contents above the page:

```mockup
title: Docs contents open, narrow
width: 400
height: 460
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><button class="hel-button clickable-icon" title="Contents" aria-label="Contents"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="grow"><div class="hel-omnibox grow" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></div></div><div class="cols" style="display:block"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Contents</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Start</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Write</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Sessions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:2"><span class="hel-toc-text">Chat</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:2"><span class="hel-toc-text">Harness</span></button></li><li><button class="hel-toc-item is-active" style="--hel-toc-depth:2"><span class="hel-toc-text">Reusable agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">In the note</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Plan and ship</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Build apps</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Reference</span></button></li></ol></div></nav></div>
```

## Docs, layout B (comparison)

The same page with no section tabs: everything is in one sidebar. The columns button switches between A (above) and B.

```mockup
title: Docs layout B: one sidebar, wide
width: 1200
height: 620
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="cols"><div class="side" style="display:grid;gap:var(--size-4-2)"><div style="display:flex;justify-content:space-between;align-items:center"><span class="name">Helenite Docs</span><button class="hel-button clickable-icon" title="Compare layout" aria-label="Compare layout"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg></button></div><div class="hel-omnibox grow" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Contents</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Start</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Write</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span class="hel-toc-text">Sessions</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:2"><span class="hel-toc-text">Chat</span></button></li><li><button class="hel-toc-item is-active" style="--hel-toc-depth:2"><span class="hel-toc-text">Reusable agents</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:1"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">In the note</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Plan and ship</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Build apps</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span class="hel-toc-text">Reference</span></button></li></ol></div></nav></div><div class="main"><div class="crumbs" aria-label="Breadcrumbs"><span>Agents</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span>Sessions</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span style="color:var(--text-normal);overflow:hidden;text-overflow:ellipsis">Reusable agents and the Agent manager</span></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Reusable agents and the Agent manager</div></div><div class="hel-card-body"><p class="muted">Save an agent with what starts it and what it may do.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Scheduled agents run while Helenite is open. A missed run happens once when it reopens.</div></div><h2>Create one</h2><div class="shot">screenshot: Agent manager (Frame with caption)</div><h2>Triggers</h2><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">agent.md</span><button class="hel-button clickable-icon" title="Copy code" aria-label="Copy code"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><pre class="hel-code-block">trigger: schedule&#10;every: weekday 09:00</pre></div><div class="hel-column-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Session notes</div></div><div class="hel-card-body">The note beside each chat.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Subagents</div></div><div class="hel-card-body">Hand work off, read results in one inbox.</div></div></div></div></div><div class="pager"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 19-7-7 7-7M19 12H5"/></svg>Ask</button><button class="hel-button">Subagents and the inbox<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div><div class="otp"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">On this page</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item is-active" style="--hel-toc-depth:0"><span class="hel-toc-text">Create one</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Triggers</span></button></li></ol></div></nav></div></div>
```

```mockup
title: Docs layout B, narrow
width: 400
height: 700
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><button class="hel-button clickable-icon" title="Contents" aria-label="Contents"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="grow"><div class="hel-omnibox grow" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></div><button class="hel-button clickable-icon" title="Compare layout" aria-label="Compare layout"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg></button></div><div class="cols" style="display:block"><div class="main"><div class="crumbs" aria-label="Breadcrumbs"><span>Agents</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span>Sessions</span><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg><span style="color:var(--text-normal);overflow:hidden;text-overflow:ellipsis">Reusable agents and the Agent manager</span></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Reusable agents and the Agent manager</div></div><div class="hel-card-body"><p class="muted">Save an agent with what starts it and what it may do.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Scheduled agents run while Helenite is open. A missed run happens once when it reopens.</div></div><h2>Create one</h2><div class="shot">screenshot: Agent manager (Frame with caption)</div><h2>Triggers</h2><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">agent.md</span><button class="hel-button clickable-icon" title="Copy code" aria-label="Copy code"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><pre class="hel-code-block">trigger: schedule&#10;every: weekday 09:00</pre></div><div class="hel-column-grid" style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Session notes</div></div><div class="hel-card-body">The note beside each chat.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Subagents</div></div><div class="hel-card-body">Hand work off, read results in one inbox.</div></div></div></div></div><div class="pager"><button class="hel-button"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 19-7-7 7-7M19 12H5"/></svg>Ask</button><button class="hel-button">Subagents and the inbox<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div></div>
```

## Search

A click or `/` opens the box. Picking a row opens that page or heading.

```mockup
title: Search, wide
width: 1100
height: 290
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">Helenite Docs</span><div class="hel-tabs" role="tablist"><button class="hel-tab">Start</button><button class="hel-tab">Write</button><button class="hel-tab is-active">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build apps</button><button class="hel-tab">Reference</button></div><span class="end"><div style="position:relative" class="find"><div class="hel-omnibox is-open"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><input class="hel-input hel-omnibox-input" value="trigger"></div><div class="hel-popover" style="position:absolute;top:36px;right:0;left:0;min-width:260px"><div class="hel-popover-body"><div class="hel-omnibox-group">Agents</div><div class="hel-list-row is-active"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/></svg><div class="hel-list-row-title">Reusable agents</div><div class="hel-list-row-meta">Triggers</div></div><div class="hel-list-row"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/></svg><div class="hel-list-row-title">Subagents and the inbox</div></div><div class="hel-omnibox-group">Reference</div><div class="hel-list-row"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/></svg><div class="hel-list-row-title">Agent note format</div></div></div></div></div></span></div><div style="height:240px"></div>
```

```mockup
title: Search, narrow, no results
width: 400
height: 290
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><button class="hel-button clickable-icon" title="Contents" aria-label="Contents"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="grow"><div style="position:relative" class="grow"><div class="hel-omnibox is-open"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><input class="hel-input hel-omnibox-input" value="sync"></div><div class="hel-popover" style="position:absolute;top:36px;right:0;left:0;min-width:260px"><div class="hel-popover-body"><div class="hel-list-row"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><div class="hel-list-row-title">No pages match “sync”</div></div></div></div></div></div></div><div style="height:240px"></div>
```

## Empty and missing states

```mockup
title: Unknown page, wide
width: 900
height: 220
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">Helenite Docs</span><div class="hel-tabs" role="tablist"><button class="hel-tab is-active">Start</button><button class="hel-tab">Write</button><button class="hel-tab">Agents</button><button class="hel-tab">Plan and ship</button><button class="hel-tab">Build apps</button><button class="hel-tab">Reference</button></div><span class="end"><div class="hel-omnibox find" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></span></div><div class="hel-empty" style="display:grid;justify-items:center;gap:var(--size-4-3);padding:var(--size-4-6)"><div>This page is not in the docs.</div><button class="hel-button">Go to the first page</button></div>
```

```mockup
title: Unknown page, narrow
width: 400
height: 220
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><button class="hel-button clickable-icon" title="Contents" aria-label="Contents"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="grow"><div class="hel-omnibox grow" title="Search docs (/)"><span class="hel-omnibox-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><div class="hel-omnibox-location muted">Search docs</div></div></div></div><div class="hel-empty" style="display:grid;justify-items:center;gap:var(--size-4-3);padding:var(--size-4-6)"><div>This page is not in the docs.</div><button class="hel-button">Go to the first page</button></div>
```

- No pages at all: the current "No pages yet. Add one to docs.json." stays.
- A page with fewer than two headings has no "On this page".
- The first page has no Previous and the last no Next.

## Product demos

Scripted, looping animations drawn from design-system parts, not screen recordings. Four of them: writing notes, an agent session, the work queue, building an app.

```mockup
title: Demo player, wide
width: 760
height: 240
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div>
```

```mockup
title: Demo player, narrow (side column dropped)
width: 380
height: 240
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div>
```

With reduced motion the finished frame shows, paused.

## Site: Home

```mockup
title: Home, wide
width: 1000
height: 1100
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"></span><div class="hel-tabs" role="tablist"><button class="hel-tab is-active">Home</button><button class="hel-tab">Features</button><button class="hel-tab">Library</button><button class="hel-tab">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button mod-cta">Get Helenite</button></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Your notes, your agents and your apps, in one workspace</h1><p class="hel-hero-lead">A markdown vault, an IDE for Claude Code, and a place to build small apps from your notes.</p><div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div></section><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div><div class="split"><div><h2>Write</h2><p class="muted">Plain markdown files you own.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div class="split"><div><h2>Plan and ship</h2><p class="muted">Tickets that agents pick up.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><h2>Use cases</h2><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Solo builder</div></div><div class="hel-card-body">Build an app by chat, publish it.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Writer</div></div><div class="hel-card-body">A vault with an agent beside it.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Home lab</div></div><div class="hel-card-body">Dashboards over your own notes.</div></div></div><div class="hel-card is-attention"><div class="hel-card-head"><div class="hel-card-title">Build your first app this afternoon</div></div><div class="hel-card-footer"><button class="hel-button mod-cta">Get Helenite</button></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

```mockup
title: Home, narrow
width: 400
height: 1400
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"><button class="hel-button clickable-icon" title="Pages" aria-label="Pages"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></span></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Your notes, your agents and your apps, in one workspace</h1><p class="hel-hero-lead">A markdown vault, an IDE for Claude Code, and a place to build small apps from your notes.</p><div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div></section><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div><div class="split one"><div><h2>Write</h2><p class="muted">Plain markdown files you own.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div class="split one"><div><h2>Plan and ship</h2><p class="muted">Tickets that agents pick up.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><h2>Use cases</h2><div style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Solo builder</div></div><div class="hel-card-body">Build an app by chat, publish it.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Writer</div></div><div class="hel-card-body">A vault with an agent beside it.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Home lab</div></div><div class="hel-card-body">Dashboards over your own notes.</div></div></div><div class="hel-card is-attention"><div class="hel-card-head"><div class="hel-card-title">Build your first app this afternoon</div></div><div class="hel-card-footer"><button class="hel-button mod-cta">Get Helenite</button></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

## Site, look B (comparison)

Left-aligned hero beside a demo, sections as alternating bands. Same words, same pages; only Home and Features differ.

```mockup
title: Site look B: showcase, wide
width: 1000
height: 1150
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"></span><div class="hel-tabs" role="tablist"><button class="hel-tab is-active">Home</button><button class="hel-tab">Features</button><button class="hel-tab">Library</button><button class="hel-tab">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button mod-cta">Get Helenite</button></div><div class="page" style="max-width:none"><div class="split"><div><h1 class="hel-hero-title" style="text-align:start">Your notes, your agents and your apps</h1><p class="muted">One workspace for your Mac.</p><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="background:var(--background-secondary);border-radius:var(--radius-l);padding:var(--size-4-4)"><div class="split"><div><h2>Write</h2><p class="muted">Plain markdown files you own.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div></div><div class="split"><div><h2>Agents</h2><p class="muted">Chat over Claude Code.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="background:var(--background-secondary);border-radius:var(--radius-l);padding:var(--size-4-4)"><div class="split"><div><h2>Plan and ship</h2><p class="muted">Tickets that agents pick up.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div></div><h2>Use cases</h2><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Solo builder</div></div><div class="hel-card-body">Build and publish.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Writer</div></div><div class="hel-card-body">A vault with an agent.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Home lab</div></div><div class="hel-card-body">Dashboards over notes.</div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

```mockup
title: Site look B, narrow
width: 400
height: 1350
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"><button class="hel-button clickable-icon" title="Pages" aria-label="Pages"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></span></div><div class="page" style="max-width:none"><div class="split one"><div><h1 class="hel-hero-title" style="text-align:start">Your notes, your agents and your apps</h1><p class="muted">One workspace for your Mac.</p><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="background:var(--background-secondary);border-radius:var(--radius-l);padding:var(--size-4-4)"><div class="split one"><div><h2>Write</h2><p class="muted">Plain markdown files you own.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div></div><div class="split one"><div><h2>Agents</h2><p class="muted">Chat over Claude Code.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="background:var(--background-secondary);border-radius:var(--radius-l);padding:var(--size-4-4)"><div class="split one"><div><h2>Plan and ship</h2><p class="muted">Tickets that agents pick up.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div></div><h2>Use cases</h2><div style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Solo builder</div></div><div class="hel-card-body">Build and publish.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Writer</div></div><div class="hel-card-body">A vault with an agent.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Home lab</div></div><div class="hel-card-body">Dashboards over notes.</div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

## Site: Features

```mockup
title: Features, wide
width: 1000
height: 780
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"></span><div class="hel-tabs" role="tablist"><button class="hel-tab">Home</button><button class="hel-tab is-active">Features</button><button class="hel-tab">Library</button><button class="hel-tab">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button mod-cta">Get Helenite</button></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">What Helenite does</h1><p class="hel-hero-lead">Write, run agents, plan and ship, build apps.</p><div class="hel-hero-actions"></div></section><div class="split"><div><h2>Agents</h2><p class="muted">Chat over Claude Code with its note beside it.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Questions as widgets</div></div><div class="hel-card-body">Pick an option in the note.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Reusable agents</div></div><div class="hel-card-body">Saved, with triggers.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Inbox</div></div><div class="hel-card-body">Results in one place.</div></div></div><div class="split"><div><h2>Build apps</h2><p class="muted">Sandboxed apps from your notes.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="rail">Vault<br>Ideas.md<br>Plan.md<br>Chats</div><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

```mockup
title: Features, narrow
width: 400
height: 1050
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"><button class="hel-button clickable-icon" title="Pages" aria-label="Pages"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></span></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">What Helenite does</h1><p class="hel-hero-lead">Write, run agents, plan and ship, build apps.</p><div class="hel-hero-actions"></div></section><div class="split one"><div><h2>Agents</h2><p class="muted">Chat over Claude Code with its note beside it.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Questions as widgets</div></div><div class="hel-card-body">Pick an option in the note.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Reusable agents</div></div><div class="hel-card-body">Saved, with triggers.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Inbox</div></div><div class="hel-card-body">Results in one place.</div></div></div><div class="split one"><div><h2>Build apps</h2><p class="muted">Sandboxed apps from your notes.</p><button class="hel-button">Read more<svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div><div class="demo"><div class="win"><div class="body"><div class="muted">Plan.md · agent session</div><div>You: add a reading list app</div><div class="hel-card"><div class="hel-card-body">Which view first?<br><button class="hel-button mod-cta">List</button> <button class="hel-button">Board</button></div></div></div></div><div class="foot"><span>Agent asks, you pick</span><button class="hel-button clickable-icon" title="Pause demo" aria-label="Pause demo"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button></div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

## Site: Download

```mockup
title: Download, wide
width: 1000
height: 440
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"></span><div class="hel-tabs" role="tablist"><button class="hel-tab">Home</button><button class="hel-tab">Features</button><button class="hel-tab">Library</button><button class="hel-tab">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button mod-cta">Get Helenite</button></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Get Helenite</h1><p class="hel-hero-lead">For Mac. Not public yet: the first public build is on its way.</p><div class="hel-hero-actions"><button class='hel-button'>See what it does</button></div></section><div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Requirements</div></div><div class="hel-card-body">macOS. Claude Code for agents.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">After install</div></div><div class="hel-card-body">Pick a vault, then follow the quickstart.</div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

```mockup
title: Download, narrow
width: 400
height: 560
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"><button class="hel-button clickable-icon" title="Pages" aria-label="Pages"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></span></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Get Helenite</h1><p class="hel-hero-lead">For Mac. Not public yet: the first public build is on its way.</p><div class="hel-hero-actions"><button class='hel-button'>See what it does</button></div></section><div style="display:grid;grid-template-columns:1fr;gap:var(--size-4-2)"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Requirements</div></div><div class="hel-card-body">macOS. Claude Code for agents.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">After install</div></div><div class="hel-card-body">Pick a vault, then follow the quickstart.</div></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

## Site: Changelog

It shows the same entries as the docs changelog. With none it says "Nothing to report yet."

```mockup
title: Changelog, wide
width: 1000
height: 460
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"></span><div class="hel-tabs" role="tablist"><button class="hel-tab">Home</button><button class="hel-tab">Features</button><button class="hel-tab">Library</button><button class="hel-tab is-active">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button mod-cta">Get Helenite</button></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Changelog</h1><p class="hel-hero-lead">What changed, newest first.</p><div class="hel-hero-actions"></div></section><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">13 December 2026</div></div><div class="hel-card-body"><ul><li>New docs layout with search.</li><li>Site demos.</li></ul></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Earlier</div></div><div class="hel-card-body"><p class=muted>The first entry is written by the content task.</p></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

```mockup
title: Changelog, narrow
width: 400
height: 520
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><span class="name">◆ helenite</span><span class="end"><button class="hel-button clickable-icon" title="Pages" aria-label="Pages"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></span></div><div class="page"><section class="hel-hero"><h1 class="hel-hero-title">Changelog</h1><p class="hel-hero-lead">What changed, newest first.</p><div class="hel-hero-actions"></div></section><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">13 December 2026</div></div><div class="hel-card-body"><ul><li>New docs layout with search.</li><li>Site demos.</li></ul></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Earlier</div></div><div class="hel-card-body"><p class=muted>The first entry is written by the content task.</p></div></div><div class="foot-s">helenite. This page is itself a Helenite app.</div></div>
```

## Library entry

The Hub's entry screen, with its cards regrouped into Security and Health. The list is unchanged; the site's Library tab opens it. A value that could not be fetched says "Not checked".

```mockup
title: Library entry, wide
width: 900
height: 720
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><h2 style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Kanban</h2><span class="hel-badge">Official</span><span class="end"></span><button class="hel-button clickable-icon" title="Open the source" aria-label="Open the source"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button class="hel-button clickable-icon" title="Copy link" aria-label="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div><div class="page"><p>Notes as cards on a board. By 0snug0.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Install from Settings, Community plugins.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Security</div></div><div class="hel-card-body"><div class="hel-kv"><div class="hel-kv-row"><span class="hel-kv-key">Asks for</span><span class="hel-kv-value">Vault files</span></div><div class="hel-kv-row"><span class="hel-kv-key">Network and secrets</span><span class="hel-kv-value">None declared, none found</span></div><div class="hel-kv-row"><span class="hel-kv-key">Checks</span><span class="hel-kv-value">Passed</span></div><div class="hel-kv-row"><span class="hel-kv-key">Vulnerable dependencies</span><span class="hel-kv-value">None</span></div><div class="hel-kv-row"><span class="hel-kv-key">Built from source here</span><span class="hel-kv-value">Yes</span></div><div class="hel-kv-row"><span class="hel-kv-key">Reviewed version</span><span class="hel-kv-value">1.2.0</span></div></div></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Health</div></div><div class="hel-card-body"><div class="hel-kv"><div class="hel-kv-row"><span class="hel-kv-key">Works with Helenite</span><span class="hel-kv-value">0.9 and later: current</span></div><div class="hel-kv-row"><span class="hel-kv-key">Last release</span><span class="hel-kv-value">3 days ago</span></div><div class="hel-kv-row"><span class="hel-kv-key">Open issues</span><span class="hel-kv-value">4</span></div><div class="hel-kv-row"><span class="hel-kv-key">Last commit</span><span class="hel-kv-value">2 days ago</span></div><div class="hel-kv-row"><span class="hel-kv-key">License</span><span class="hel-kv-value">MIT</span></div><div class="hel-kv-row"><span class="hel-kv-key">Size</span><span class="hel-kv-value">42 KB</span></div></div></div></div></div>
```

```mockup
title: Library entry, narrow
width: 400
height: 780
<style>
.bar{display:flex;align-items:center;gap:var(--size-4-3);border-bottom:1px solid var(--background-modifier-border);padding:var(--size-4-2)}
.bar .hel-tabs{margin:0}.end{margin-inline-start:auto}.name{font-weight:var(--font-semibold);white-space:nowrap}
.find{width:220px}.grow{flex:1;min-width:0}
.cols{display:flex;gap:var(--size-4-4);padding:var(--size-4-3);align-items:flex-start}.side{flex:0 0 220px}.otp{flex:0 0 180px}.main{flex:1;min-width:0;display:grid;gap:var(--size-4-3)}
.crumbs{display:flex;align-items:center;gap:var(--size-4-1);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap;overflow:hidden}
.muted{color:var(--text-muted)}.shot{border:1px dashed var(--background-modifier-border);background:var(--background-secondary);height:120px;display:grid;place-items:center;color:var(--text-muted);border-radius:var(--radius-m)}
.pager{display:flex;justify-content:space-between;gap:var(--size-4-2);flex-wrap:wrap}
.page{display:grid;gap:var(--size-4-6);padding:var(--size-4-4);max-width:760px;margin:0 auto}
.split{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--size-4-4);align-items:center}.one{grid-template-columns:1fr}
.demo{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.demo .win{display:flex;min-height:150px}.demo .rail{width:120px;background:var(--background-secondary);padding:var(--size-4-2);font-size:var(--font-ui-smaller)}
.demo .body{flex:1;padding:var(--size-4-3);display:grid;gap:var(--size-4-2);align-content:start}
.demo .foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.foot-s{text-align:center;color:var(--text-muted);font-size:var(--font-ui-smaller)}
</style>
<div class="bar"><h2 style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Kanban</h2><span class="hel-badge">Official</span><span class="end"></span><button class="hel-button clickable-icon" title="Open the source" aria-label="Open the source"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button class="hel-button clickable-icon" title="Copy link" aria-label="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div><div class="page"><p>Notes as cards on a board. By 0snug0.</p><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">Install from Settings, Community plugins.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Security</div></div><div class="hel-card-body"><div class="hel-kv"><div class="hel-kv-row"><span class="hel-kv-key">Asks for</span><span class="hel-kv-value">Vault files</span></div><div class="hel-kv-row"><span class="hel-kv-key">Network and secrets</span><span class="hel-kv-value">None declared, none found</span></div><div class="hel-kv-row"><span class="hel-kv-key">Checks</span><span class="hel-kv-value">Passed</span></div><div class="hel-kv-row"><span class="hel-kv-key">Vulnerable dependencies</span><span class="hel-kv-value">None</span></div><div class="hel-kv-row"><span class="hel-kv-key">Built from source here</span><span class="hel-kv-value">Yes</span></div><div class="hel-kv-row"><span class="hel-kv-key">Reviewed version</span><span class="hel-kv-value">1.2.0</span></div></div></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Health</div></div><div class="hel-card-body"><div class="hel-kv"><div class="hel-kv-row"><span class="hel-kv-key">Works with Helenite</span><span class="hel-kv-value">0.9 and later: current</span></div><div class="hel-kv-row"><span class="hel-kv-key">Last release</span><span class="hel-kv-value">3 days ago</span></div><div class="hel-kv-row"><span class="hel-kv-key">Open issues</span><span class="hel-kv-value">4</span></div><div class="hel-kv-row"><span class="hel-kv-key">Last commit</span><span class="hel-kv-value">2 days ago</span></div><div class="hel-kv-row"><span class="hel-kv-key">License</span><span class="hel-kv-value">MIT</span></div><div class="hel-kv-row"><span class="hel-kv-key">Size</span><span class="hel-kv-value">42 KB</span></div></div></div></div></div>
```

## Parts

**Reused**: `ui.toolbar`, `ui.tabs`, `ui.toc` (panel and ticks), `ui.omnibox`, `ui.card`, `ui.callout`, `ui.codeBlock` (copy button already there), `ui.columnGrid`, `ui.disclosure`, `ui.button`, `ui.hero`, `ui.sectionHeading`, `ui.emptyState`, and in the library `ui.badge`, `ui.keyValue`, `ui.listRow`, `ui.table`.

**Lacking, to add**: `ui.breadcrumbs`, and collapsible groups in `ui.toc`.

**New and not design-system parts**: the demo player, and the site's side-by-side "showcase" layout.

## Docs content

| Tab | Pages (new in **bold**) |
| --- | --- |
| **Start** | **Quickstart, Install, First run and vaults, Plugins and themes, Templates, Changelog** |
| Write | the six there now, **Data files, Windows and pop-outs, Homepage** |
| Agents | the eight there now, **Voice, Away from the desk (remote and cloud sessions), Skills and /ticket, Other chat providers** |
| Plan and ship | the eight there now, **Initiatives, Testing and merging, Review, Projects** |
| Build apps | the seven there now, **Permissions and data, Jobs, Plugin Studio, Plugins, Themes, Community Hub** |
| **Reference** | **App manifest, App API, Design-system parts, Command line, Shortcuts and settings** |

Stubs are expanded, `ship/git.mdx` is rewritten, and the internal package lists are removed. A **Community** group adds: browsing the library, what each signal means and how to improve it, publishing and updating. No iOS page until it is confirmed shipped.

## Decisions to lock

All my calls, taken as approved under your standing instruction.

| # | Decision | Choice |
| --- | --- | --- |
| 1 | Renderer | Extend `app-docs`; keep the Mintlify format |
| 2 | Where contents sit | Left sidebar; section tabs in the top bar; on this page at the right |
| 3 | Narrow pane | One-row bar: contents icon and search. Sections live inside contents. On this page folds above the page |
| 4 | Icon or text | Icons with tooltips for menu, copy, pause. Text for tabs, Previous, Next and page titles |
| 5 | Lines | Bar, breadcrumbs and pager buttons stay one line and cut with an ellipsis; page titles wrap |
| 6 | Empty | No search hit says so; a missing page offers the first page; few headings hide the right column |
| 7 | Demo clips | Live scripted animations in both apps; video files are recorded from them for sharing |
| 8 | Screenshots | Light theme, sample vault only, inside the app |
| 9 | Site pages | Home, Features, Library, Changelog, Docs, and the Get Helenite button to Download. Use cases sit on Home |
| 10 | Pricing | No page until there are prices; the section system can take one |
| 11 | Look | Theme colours and the brand mark only, so it follows light and dark |
| 12 | Variants | Docs layout A and B (A recommended), site look A and B (A recommended), our renderer and a Starlight build (ours recommended) |
| 13 | Signals | Rows under Security and Health, no score, installs not shown (unknown) |
| 14 | Submit command | `npm run submit`, not `publish`, which npm runs on its own |

# 3. Tasks

| Task | What | Needs first |
| --- | --- | --- |
| HELENITEEX-50 | Design system: breadcrumbs and collapsible contents groups | none |
| HELENITEEX-51 | Shared demos package and video recorder | none |
| HELENITEEX-53 | Community library: signals, entry screen, one-command submit | none |
| HELENITEEX-47 | Docs renderer: layouts A and B, search, heading links, web export | 50, 51 |
| HELENITEEX-52 | Docs content, quickstart, reference, community pages, changelog, screenshots | 51, 53 |
| HELENITEEX-54 | Starlight comparison build of the docs | 52 |
| HELENITEEX-48 | Marketing site, looks A and B, library tab | 51, 53 |

## How the whole is checked

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`, and `pnpm --filter @helenite/helenite-site-app build:web`.
- `node scripts/design-check.mjs` clean on each changed package.
- Screenshots of each screen above, wide and narrow, light and dark, with long titles and the empty states.
- Back and Forward walk pages and heading jumps.

## Not doing

- No versioned docs, translations, analytics or feedback widget.
- No release, no publishing to a public address, no real submission to any repository. The pull request stays open for you.
