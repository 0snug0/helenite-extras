# Link suggestions

Type `[[` and Helenite offers your notes, then a note's headings after `#`. **To approve it, move its ticket to Up next.**

## Why

"Typing `[[` does not suggest note names. Type the name, or copy it from the quick switcher" (`docs/site/write/links.mdx`). A name typed from memory is easy to get slightly wrong, and a wrong name makes a link to nothing. This is also one of the first things someone coming from Obsidian will miss.

## What changes

- `[[` opens a list at the cursor and narrows it as you type. Enter puts in the link and closes the brackets.
- A note is found by its name or an alias. Choosing an alias writes `[[Note|alias]]`.
- `#` after a name lists that note's headings.
- Agent sessions come last, so you can link the session where something was decided.

```mockup
title: Notes, after [[
width: 820
height: 400
<style>
.ed h4{margin-top:0}.ed p{margin-bottom:var(--size-4-1)}
.ed{position:relative;padding:var(--size-4-4);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.lk{color:var(--text-faint)}
.ed .suggestion-container{position:relative;left:auto;top:auto;width:min(420px,100%);max-width:none}
.suggestion-content{min-width:0;flex:1}
.suggestion-title,.suggestion-note{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style><div class="ed"><h4>Saturday</h4><p>We pack the car on Friday, following <span class="lk">[[</span>trip<span class="caret"></span></p><div class="suggestion-container mod-search-suggestion"><div class="suggestion">
<div class="suggestion-item mod-complex is-selected"><div class="suggestion-content"><div class="suggestion-title">Trip planner</div><div class="suggestion-note">Projects</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-file-text" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></span></div></div><div class="suggestion-item mod-complex "><div class="suggestion-content"><div class="suggestion-title">Trip budget</div><div class="suggestion-note">Alias of Money for the summer · Home</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-forward" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/></svg></span></div></div><div class="suggestion-item mod-complex "><div class="suggestion-content"><div class="suggestion-title">Road trip playlist</div><div class="suggestion-note">Music</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-file-text" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></span></div></div><div class="suggestion-item mod-complex "><div class="suggestion-content"><div class="suggestion-title">Plan the trip app</div><div class="suggestion-note">Agent session · 14 Dec</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></span></div></div></div><div class="prompt-instructions"><div class="prompt-instruction"><span class="prompt-instruction-command">↵</span><span>link</span></div><div class="prompt-instruction"><span class="prompt-instruction-command">#</span><span>heading</span></div><div class="prompt-instruction"><span class="prompt-instruction-command">|</span><span>shown text</span></div></div></div></div>
```

Look at the order: names that start with your word, then aliases, then other matches, then sessions.

```mockup
title: Headings, after #, in a narrow pane
width: 380
height: 320
<style>
.ed h4{margin-top:0}.ed p{margin-bottom:var(--size-4-1)}
.ed{position:relative;padding:var(--size-4-4);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.lk{color:var(--text-faint)}
.ed .suggestion-container{position:relative;left:auto;top:auto;width:min(420px,100%);max-width:none}
.suggestion-content{min-width:0;flex:1}
.suggestion-title,.suggestion-note{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style><div class="ed"><h4>Saturday</h4><p>We pack the car, see <span class="lk">[[</span>Trip planner#pa<span class="caret"></span></p><div class="suggestion-container mod-search-suggestion"><div class="suggestion">
<div class="suggestion-item mod-complex is-selected"><div class="suggestion-content"><div class="suggestion-title">Packing list</div><div class="suggestion-note">Trip planner</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-heading-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1"/></svg></span></div></div><div class="suggestion-item mod-complex "><div class="suggestion-content"><div class="suggestion-title">Parking near the lake</div><div class="suggestion-note">Trip planner › Saturday</div></div><div class="suggestion-aux"><span class="suggestion-flair"><svg class="svg-icon lucide-heading-3" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2"/><path d="M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2"/></svg></span></div></div></div><div class="prompt-instructions"><div class="prompt-instruction"><span class="prompt-instruction-command">↵</span><span>link to heading</span></div><div class="prompt-instruction"><span class="prompt-instruction-command">esc</span><span>close</span></div></div></div></div>
```

The list stays inside the pane, and long names are cut with an ellipsis.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Rows | Two lines: the name, then its folder | One line: two notes with one name would look the same |
| Kind of match | An icon at the end of the row, with a tooltip | A word on every row |
| No match | The list closes and what you typed stays | A "Create note" row: a link to a missing note is already allowed |
| What it writes | The shortest unique name, as Helenite does when you rename a note | The full path |
| Agent sessions | Last, and at most three | Left out |

## Where it is built

A plugin in this repository, `catalog/plugins/link-suggestions`. Checked in the code:

- `registerEditorSuggest` and `EditorSuggest` exist, and draw the list with Obsidian's classes, so themes style it (`packages/obsidian-api/src/workspace/suggest.ts` in the helenite repository).
- Names, aliases and headings come from the metadata cache. `getLinkSuggestions` lists files only, so the plugin adds aliases itself.

It is the smallest of the three. The main risk is the editor closing brackets by itself: the build checks that Enter never leaves `]]]]`.

## Not in the first version

Block links (`#^`), tags after `#` in plain text, and suggestions inside `![[` embeds.
