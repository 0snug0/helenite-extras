# Find in note

`Cmd+F` finds words in the note you are reading or writing. **To approve it, move its ticket to Up next.**

## Why

"There is no find-in-note panel" (`docs/site/write/editor.mdx`). `Cmd+F` is set aside for it, but no command answers, so in a note the key does nothing. The key works in the Browser tab and in data files, which makes the gap odd. Design notes and session notes are long, and the Search plugin (HELENITEEX-95) takes you to a note, not around in it.

## What changes

- `Cmd+F` in a note opens a small bar at the top right, filled with the words you have selected.
- Every match is marked. `Enter` goes to the next, `Shift+Enter` to the one before, `Esc` closes the bar.
- It works the same in Reading view and while editing.

```mockup
title: Find in a note (try the arrows)
width: 760
height: 400
<style>
.n{position:relative;height:100%;padding:var(--size-4-8) var(--size-4-6) var(--size-4-4);font-size:var(--font-text-size);line-height:var(--line-height-normal);box-sizing:border-box}
.n h2{margin-top:var(--size-4-4)}
.n mark{background:var(--text-highlight-bg);color:var(--text-normal);border-radius:var(--radius-s)}
.n mark.cur{outline:2px solid var(--interactive-accent)}
.find{position:absolute;top:var(--size-4-2);right:var(--size-4-3);display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-2);width:340px;max-width:calc(100% - 2 * var(--size-4-3));box-sizing:border-box;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);box-shadow:var(--shadow-s)}
.find input.hel-input{flex:1;min-width:0;width:auto}
.count{white-space:nowrap}
</style><div class="n"><h2>Trip planner</h2><p>The planner has to work <mark data-n="1">offline</mark>: there is no signal in the valley.</p><h4>Maps</h4><p>Save the map tiles before you leave, so <mark data-n="2" class=cur>offline</mark> routes still draw. A route changed on the way is kept on the phone.</p><h4>To check</h4><ul><li>Open a trip <mark data-n="3">offline</mark> on the phone</li><li>Change a stop while <mark data-n="4">offline</mark>, then connect again</li></ul><div class="find" role="search"><input type="search" class="hel-input hel-search" value="offline" aria-label="Find in note" placeholder="Find in note"><span class="count hel-status-text" id="count">2 of 4</span><button class="hel-button clickable-icon is-icon" id=prev aria-label="Previous match" title="Previous match"><svg class="svg-icon lucide-chevron-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg></button><button class="hel-button clickable-icon is-icon" id=next aria-label="Next match" title="Next match"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><button class="hel-button clickable-icon is-icon" aria-label="Close" title="Close"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div></div>
<script>
let at = 2; const all = document.querySelectorAll('mark');
const go = (d) => { at = (at - 1 + d + all.length) % all.length + 1; all.forEach((x) => x.classList.toggle('cur', Number(x.dataset.n) === at)); count.textContent = at + ' of ' + all.length; };
next.addEventListener('click', () => go(1)); prev.addEventListener('click', () => go(-1));
</script>
```

Look at the match with the ring: that is the one you are on, and the count says which.

```mockup
title: The same note in a narrow pane
width: 380
height: 560
<style>
.n{position:relative;height:100%;padding:var(--size-4-8) var(--size-4-6) var(--size-4-4);font-size:var(--font-text-size);line-height:var(--line-height-normal);box-sizing:border-box}
.n h2{margin-top:var(--size-4-4)}
.n mark{background:var(--text-highlight-bg);color:var(--text-normal);border-radius:var(--radius-s)}
.n mark.cur{outline:2px solid var(--interactive-accent)}
.find{position:absolute;top:var(--size-4-2);right:var(--size-4-3);display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-2);width:340px;max-width:calc(100% - 2 * var(--size-4-3));box-sizing:border-box;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);box-shadow:var(--shadow-s)}
.find input.hel-input{flex:1;min-width:0;width:auto}
.count{white-space:nowrap}
.n{padding-top:calc(var(--size-4-12) + var(--size-4-2))}
</style><div class="n"><h2>Trip planner</h2><p>The planner has to work <mark data-n="1">offline</mark>: there is no signal in the valley.</p><h4>Maps</h4><p>Save the map tiles before you leave, so <mark data-n="2" class=cur>offline</mark> routes still draw. A route changed on the way is kept on the phone.</p><h4>To check</h4><ul><li>Open a trip <mark data-n="3">offline</mark> on the phone</li><li>Change a stop while <mark data-n="4">offline</mark>, then connect again</li></ul><div class="find" role="search"><input type="search" class="hel-input hel-search" value="offline" aria-label="Find in note" placeholder="Find in note"><span class="count hel-status-text" id="count">2 of 4</span><button class="hel-button clickable-icon is-icon" id=prev aria-label="Previous match" title="Previous match"><svg class="svg-icon lucide-chevron-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg></button><button class="hel-button clickable-icon is-icon" id=next aria-label="Next match" title="Next match"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><button class="hel-button clickable-icon is-icon" aria-label="Close" title="Close"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div></div>
<script>
let at = 2; const all = document.querySelectorAll('mark');
const go = (d) => { at = (at - 1 + d + all.length) % all.length + 1; all.forEach((x) => x.classList.toggle('cur', Number(x.dataset.n) === at)); count.textContent = at + ' of ' + all.length; };
next.addEventListener('click', () => go(1)); prev.addEventListener('click', () => go(-1));
</script>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | A bar over the top right of the note | A row that pushes the text down |
| Narrow pane | The bar takes the whole width, and the note starts below it | Hiding the count |
| Buttons | Icons with tooltips: previous, next, close | Words |
| Capital letters | Ignored | A match-case button |
| Hidden text | Editing finds text in the markdown, such as a link's address. Reading view finds only what you see | One rule for both |
| Empty box | No count | "0 of 0" |
| Nothing found | "No matches" in place of the count | A message under the bar |

## Where it is built

A plugin in this repository, `catalog/plugins/find-in-note`. Checked in the code of the helenite repository:

- `Cmd+F` is already the key of `editor:open-search`, and nothing registers that command (`packages/obsidian-api/src/default-hotkeys.ts`). Search claimed its own waiting command the same way.
- Plugins can use the editor's search package, `@codemirror/search` (`apps/desktop/src/renderer/host-require.ts`), and add to the editor with `registerEditorExtension` (`packages/obsidian-api/src/core/plugin.ts`).
- Reading view draws the whole note at once in `previewMode.containerEl` (`workspace/preview-view.ts`), so every match can be found there. The marks use the browser's own highlight feature, which leaves the note's page untouched. Nothing in Helenite uses that feature yet, so the build checks it first.

The main risk is two ways of finding, one for editing and one for reading, that must feel like one.

## Not in the first version

Replace, match case, whole words, and finding in apps, tickets or chats.
