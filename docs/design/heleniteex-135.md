# Point at a file

Type `@` in a session's message box and pick a file, instead of typing its path. **To approve it, move its ticket to Up next.**

## Why

Most requests to an agent are about a file, and the agent works faster when it is told which one. In Helenite's message boxes you type the path from memory, or copy it from the Files menu and paste it. `/` opens a list of commands there, but `@` does nothing: the only list in the box is the one for `/` (`packages/ui/src/composer.ts`).

In Claude Code's own terminal `@` does list files. You lose that when you use the chat, which is how sessions open.

## What changes

- `@` in the New session box, or in a running session's box, opens a list under the box, or over it where there is more room. It narrows as you type.
- With nothing typed yet, it lists the files you had open last.
- Enter or Tab puts the path in the text, as `@src/maps/lake-map.ts`. You go on typing.
- Notes, code, pictures and folders are all listed.

```mockup
title: After typing @lake
width: 760
height: 380
<style>
.ns{padding:var(--size-4-6) var(--size-4-4);max-width:680px;margin:0 auto}
.gr{text-align:center;font-size:var(--font-ui-large);margin-bottom:var(--size-4-4)}
.bx{position:relative}
.tx{min-height:4.5em;padding:var(--size-2-2) 0;font-size:var(--font-ui-small);line-height:1.5;color:var(--text-normal)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.bx .hel-composer-menu{position:absolute;left:0;right:0;top:calc(100% + var(--size-4-1))}
.hel-composer-menu-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto!important;min-width:0}
.hel-composer-menu-desc{flex:1 1 30%}
</style><div class="ns"><div class="gr">What should we work on in Trips?</div><div class="bx"><div class="hel-composer is-card"><div class="tx">Add a rain plan to @lake<span class="caret"></span></div><div class="hel-composer-footer"><button class="hel-button clickable-icon is-icon hel-composer-send" aria-label="Start session" title="Start session"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div></div><div class="hel-composer-menu" role="listbox" aria-label="Files"><div class="hel-composer-menu-item is-selected" role="option" aria-selected="true" title="src/maps/lake-map.ts"><span class="hel-composer-menu-name">lake-map.ts</span><span class="hel-composer-menu-desc">src/maps</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Trips/2026/House/Lake house rules.md"><span class="hel-composer-menu-name">Lake house rules.md</span><span class="hel-composer-menu-desc">Trips/2026/House</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Pictures/lake/"><span class="hel-composer-menu-name">lake/</span><span class="hel-composer-menu-desc">Pictures</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Trips/2026/Weekend at the lake.md"><span class="hel-composer-menu-name">Weekend at the lake.md</span><span class="hel-composer-menu-desc">Trips/2026</span></div></div></div></div>
```

Look at the second column: the folder tells two files with one name apart.

```mockup
title: In a narrow pane
width: 380
height: 380
<style>
.ns{padding:var(--size-4-6) var(--size-4-4);max-width:680px;margin:0 auto}
.gr{text-align:center;font-size:var(--font-ui-large);margin-bottom:var(--size-4-4)}
.bx{position:relative}
.tx{min-height:4.5em;padding:var(--size-2-2) 0;font-size:var(--font-ui-small);line-height:1.5;color:var(--text-normal)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.bx .hel-composer-menu{position:absolute;left:0;right:0;top:calc(100% + var(--size-4-1))}
.hel-composer-menu-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto!important;min-width:0}
.hel-composer-menu-desc{flex:1 1 30%}
</style><div class="ns"><div class="gr">What should we work on in Trips?</div><div class="bx"><div class="hel-composer is-card"><div class="tx">Add a rain plan to @lake<span class="caret"></span></div><div class="hel-composer-footer"><button class="hel-button clickable-icon is-icon hel-composer-send" aria-label="Start session" title="Start session"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div></div><div class="hel-composer-menu" role="listbox" aria-label="Files"><div class="hel-composer-menu-item is-selected" role="option" aria-selected="true" title="src/maps/lake-map.ts"><span class="hel-composer-menu-name">lake-map.ts</span><span class="hel-composer-menu-desc">src/maps</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Trips/2026/House/Lake house rules.md"><span class="hel-composer-menu-name">Lake house rules.md</span><span class="hel-composer-menu-desc">Trips/2026/House</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Pictures/lake/"><span class="hel-composer-menu-name">lake/</span><span class="hel-composer-menu-desc">Pictures</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Trips/2026/Weekend at the lake.md"><span class="hel-composer-menu-name">Weekend at the lake.md</span><span class="hel-composer-menu-desc">Trips/2026</span></div></div></div></div>
```

Names and folders are cut with an ellipsis, and the whole path shows on hover.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Looks and keys | The same as the `/` list: arrows, Enter or Tab, Esc | A new kind of menu |
| When it opens | `@` at the start or after a space | Any `@`, which would get in the way of an email address |
| Order | Name starts with your letters, then name contains them, then the folder. Recent files first within each | Alphabetical |
| Rows shown | 20 at most, scrolling | All: a project can hold thousands |
| What it writes | The path from the folder the session works in, as plain text | A coloured pill, which the sent message would not have |
| Names with spaces | The path in quotes after the `@`, so the agent sees where it ends. The build checks that Claude Code reads it | As it is |
| No match | The list closes and Enter sends as usual | "No files", with Enter doing nothing |
| Other agents than Claude Code | The same text. They read it as a path | Hiding the list |

## Where it is built

A plugin in this repository, `catalog/plugins/file-mentions`. Checked in the code of the helenite repository:

- Both boxes are the same editor, and it loads what plugins add with `registerEditorExtension` (`packages/obsidian-api/src/workspace/embed-editor.ts`, `src/ui/design/markdown-field.ts`). Notes load it too, so the plugin acts only inside a message box (`.hel-composer`).
- `registerEditorSuggest`, which Link suggestions uses, does not reach these boxes: only a note's editor calls it (`md-edit-view.ts`). So the plugin draws its own list, with the `/` list's classes.
- `vault.getFiles()` leaves out dot folders and `node_modules` (`src/vault/vault-tree.ts`), and `workspace.getLastOpenFiles()` gives the recent ones.
- Helenite already sends screenshots to Claude Code as `@` paths, and closes a path at the very end of a message so that Enter sends it (`closeMention` in `plugins/core-terminal/src/chat/tui.ts`).

The main risk is Enter: it must pick a file while the list is open, and never send the message.

## Not in the first version

The New ticket box, naming a line or a heading, tickets and sessions after `@`, and dropping a file onto the box.
