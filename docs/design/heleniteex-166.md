# Hub pages: how to use it

A Community Hub page tells you how to use an item and what each version changed, before the security tables. **To approve it, move its ticket to Up next.**

## Why

A Hub page has one sentence about the item, then two tables with twelve rows on security and health. It never says which command opens it or what you will see. That text exists: 28 of the 30 plugin folders have a README, and the Hub does not show it. Its **Versions** card is empty for all 31 items, because the scan writes no versions for anything in this repository. None of them has a picture either, so words are all there is.

## What changes

- A **How to use it** card comes first, from the item's README.
- A long README stops before its second heading. **Show more** opens the rest in place.
- **Versions** says what each version brought, newest first, and moves up under it.
- Security and Health follow, unchanged. The full-access warning stays at the top.

```mockup
title: An item's page
width: 760
height: 680
<style>.ch-name{margin:0;min-width:0;overflow-wrap:anywhere;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight)}.ch-actions{display:inline-flex;gap:var(--size-4-1);align-items:center}.ch-about{margin:0 0 var(--size-4-3);overflow-wrap:anywhere}.hel-callout{margin-block:0 var(--size-4-3)}.read p,.read ul{margin-block:0 var(--size-4-2)}</style><div class="hel-page is-readable"><div class="hel-toolbar" role="toolbar" aria-label="Entry"><h2 class="ch-name">Outline</h2><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><span class="ch-actions hel-toolbar-end"><button type="button" class="hel-button clickable-icon" aria-label="Open the source" title="Open the source"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button><button type="button" class="hel-button clickable-icon" aria-label="Copy link" title="Copy link"><svg class="svg-icon lucide-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button></span></div><p class="ch-about">A side pane with the headings of the note you are in: it marks where you are and a click goes there. By Helenite.</p><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Full access: a plugin without declared permissions can read and change every file and use the network.</div></div><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">To install: in Helenite, open Community plugins, choose Plugins and search “Outline”.</div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">How to use it</div></div><div class="hel-card-body"><div class="read"><p>A pane in the right side bar with the headings of the note you are in. Open it with the command <strong>Outline: Show</strong>.</p><ul><li>The section at the top of the note is marked, and the mark moves as you scroll, while reading and while writing.</li><li>A click takes the note to that heading.</li><li>Headings you type show up once the note is saved, a moment after you stop.</li></ul></div></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Versions</div></div><div class="hel-card-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines:2" title="Outline, a side pane with the headings of your note"><div class="hel-list-row-title">0.1.0</div><div class="hel-list-row-meta">Dec 23</div><div class="hel-list-row-sub">Outline, a side pane with the headings of your note</div></div></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Security</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Asks for</dt><dd class="hel-kv-value">Full access</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Network and secrets</dt><dd class="hel-kv-value">None declared, none found</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Checks</dt><dd class="hel-kv-value">2 warnings</dd></div></dl></div></div></div>
```

Read down the page: what it is, how to use it, what changed, then what it asks for.

```mockup
title: A longer README in a narrow pane (click Show more)
width: 380
height: 780
<style>.ch-name{margin:0;min-width:0;overflow-wrap:anywhere;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight)}.ch-actions{display:inline-flex;gap:var(--size-4-1);align-items:center}.ch-about{margin:0 0 var(--size-4-3);overflow-wrap:anywhere}.hel-callout{margin-block:0 var(--size-4-3)}.read p,.read ul{margin-block:0 var(--size-4-2)}</style><div class="hel-page is-readable"><div class="hel-toolbar" role="toolbar" aria-label="Entry"><h2 class="ch-name">Changes</h2><span class="hel-badge is-success" title="Lives in the Helenite repository">Official</span><span class="ch-actions hel-toolbar-end"><button type="button" class="hel-button clickable-icon" aria-label="Open the source" title="Open the source"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button><button type="button" class="hel-button clickable-icon" aria-label="Copy link" title="Copy link"><svg class="svg-icon lucide-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button></span></div><p class="ch-about">Shows what an agent changed, file by file and line by line. By Helenite.</p><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">How to use it</div></div><div class="hel-card-body"><div class="read"><p>What an agent changed, file by file and line by line, before or after it is committed. Open it with the command <strong>Changes: Show</strong>, in a tab, or <strong>Changes: Show in right sidebar</strong>.</p><div id="more" hidden><p><strong>Comment on a line</strong></p><p>In a worktree whose ticket is still open you can say what is wrong with a line, and send all your comments to the session at once.</p><ul><li>Point at a line and click the comment icon at its end.</li><li>Write in the box and press Enter. Nothing is sent yet.</li><li>Click <strong>Send</strong> at the top right.</li></ul></div><button type="button" class="hel-button" id="b">Show more</button></div><script>b.addEventListener("click",()=>{more.hidden=!more.hidden;b.textContent=more.hidden?"Show more":"Show less";});</script></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Versions</div></div><div class="hel-card-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines:2" title="Comment on lines in Changes and send them to the ticket's session"><div class="hel-list-row-title">0.2.0</div><div class="hel-list-row-meta">Dec 27</div><div class="hel-list-row-sub">Comment on lines in Changes and send them to the ticket's session</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines:2" title="What an agent changed, file by file and line by line"><div class="hel-list-row-title">0.1.0</div><div class="hel-list-row-meta">Dec 25</div><div class="hel-list-row-sub">What an agent changed, file by file and line by line</div></div></div></div></div>
```


## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Where the text comes from | The README, as it is on GitHub | A second text to write for the Hub |
| Notes for programmers ("Where things are", file names) | Moved under a **Development** heading in our READMEs, which the Hub leaves out | Showing them, or guessing which lines to skip |
| How it is drawn | Headings, paragraphs, lists, bold, code and `https` links. Anything else shows as plain text | Full markdown or HTML, which would let another repository's README run or load things |
| Pictures in a README | Left out | Loading them from other sites |
| What a version says | The title of the change that raised its number, without ticket and pull request numbers | A changelog file to keep by hand |
| Order | How to use it, Versions, Security, Health | Security first, as now |
| No README, or no versions | That card is not shown | An empty card |

## Where it is built

All in this repository:

- `scripts/registry/local.mjs`: reads the README beside the source, and the versions from git (it returns `changelog: []` today). The Hub's workflow already checks out the full history.
- `scripts/registry/github.mjs`: reads the README of an item in its own repository. Its versions already come from its releases.
- `packages/registry/src/scan.js` and `index.d.ts`: a new `readme` field in `index.json`, cut at 8,000 characters.
- `packages/community-hub/src/Entry.jsx`: the two cards. The small README drawer is **new**, in its own file, and only ever writes text, never HTML. No API of the app is needed.

## Not in the first version

Pictures, a README for the two plugins that have none (Homepage and Kanban), and searching inside READMEs.
