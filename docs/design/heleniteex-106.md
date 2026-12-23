# Pictures in notes

Paste or drop a picture into a note, and it is saved in the vault and shown. **To approve it, move its ticket to Up next.**

## Why

"Pasting or dropping an image into a note does not save it to the vault. Copy the file into the vault first, then embed it" (`docs/site/write/attachments.mdx`). The chat, New session and New ticket boxes do take a pasted picture, and 46 were pasted into tickets so far. A plan you write in a note is the one place where it does not work.

There is a second half: "Reading view does not draw note or image embeds" (`docs/site/write/embeds.mdx`). A picture you did add disappears when you switch to reading.

## What changes

- Paste a screenshot, or drop picture files from Finder, and they appear at the cursor.
- The file goes in the vault's folder for attachments, and the note gets a normal `![[…]]` line.
- Reading view shows the pictures too.
- One undo takes the line out again. The file stays, so an undo never deletes anything.

```mockup
title: Just after pasting a screenshot
width: 760
height: 430
<style>
.n{padding:var(--size-4-4) var(--size-4-6);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.n h2{margin-top:0}
.shot{display:block;width:100%;max-width:520px;height:auto;border-radius:var(--radius-s)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
</style><div class="n"><h2>Lake week</h2><p>The walk from camp to the lake. The dotted line is the way round the river.</p><svg class="shot" viewBox="0 0 520 230" role="img" aria-label="A pasted picture of a map with a route"><rect width="520" height="230" fill="var(--background-secondary)"/><path d="M0 170 Q120 120 230 165 T520 130 V230 H0Z" fill="var(--color-green)" opacity=".25"/><path d="M0 60 Q160 100 300 50 T520 70" fill="none" stroke="var(--color-blue)" stroke-width="14" opacity=".35"/><path d="M60 180 C140 60 250 200 330 110 S450 60 470 50" fill="none" stroke="var(--interactive-accent)" stroke-width="4" stroke-dasharray="10 7"/><circle cx="60" cy="180" r="8" fill="var(--interactive-accent)"/><circle cx="470" cy="50" r="8" fill="var(--interactive-accent)"/><text x="76" y="205" fill="var(--text-muted)" font-size="15">Camp</text><text x="452" y="82" fill="var(--text-muted)" font-size="15">Lake</text></svg><p><span class="caret"></span></p></div>
```

Look at the cursor: it is on a new line under the picture, so you can keep writing.

```mockup
title: The same note in a narrow pane
width: 380
height: 360
<style>
.n{padding:var(--size-4-4) var(--size-4-6);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.n h2{margin-top:0}
.shot{display:block;width:100%;max-width:520px;height:auto;border-radius:var(--radius-s)}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
</style><div class="n"><h2>Lake week</h2><p>The walk from camp to the lake. The dotted line is the way round the river.</p><svg class="shot" viewBox="0 0 520 230" role="img" aria-label="A pasted picture of a map with a route"><rect width="520" height="230" fill="var(--background-secondary)"/><path d="M0 170 Q120 120 230 165 T520 130 V230 H0Z" fill="var(--color-green)" opacity=".25"/><path d="M0 60 Q160 100 300 50 T520 70" fill="none" stroke="var(--color-blue)" stroke-width="14" opacity=".35"/><path d="M60 180 C140 60 250 200 330 110 S450 60 470 50" fill="none" stroke="var(--interactive-accent)" stroke-width="4" stroke-dasharray="10 7"/><circle cx="60" cy="180" r="8" fill="var(--interactive-accent)"/><circle cx="470" cy="50" r="8" fill="var(--interactive-accent)"/><text x="76" y="205" fill="var(--text-muted)" font-size="15">Camp</text><text x="452" y="82" fill="var(--text-muted)" font-size="15">Lake</text></svg><p><span class="caret"></span></p></div>
```

The plugin has one settings page. It also gives the vault's attachment folder a control, which today can only be set by editing `config.json`.

```mockup
title: Settings (change the first row)
width: 560
height: 200
<style>
.s{padding:var(--size-4-4)}
.s .setting-item{border-top:0}
</style><div class="s"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where pictures go</div><div class="setting-item-description">Also used by other plugins that save files.</div></div><div class="setting-item-control"><select class="dropdown hel-select" id="where"><option>A folder in the vault</option><option>Beside the note</option><option>The vault folder</option></select></div></div><div id="row"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Folder</div><div class="setting-item-description">Made when the first picture is saved.</div></div><div class="setting-item-control"><input type="text" class="hel-input" value="Attachments" aria-label="Folder"></div></div></div></div><script>where.addEventListener("change", () => { row.hidden = where.selectedIndex !== 0; });</script>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| File name | `Pasted image 20261222143005.png`, as Obsidian does. A dropped file keeps its name | Asking for a name each time |
| Folder | The one the vault has set. With none set, `Attachments` | Loose in the vault folder, which is Helenite's default |
| After saving | Nothing but the picture | A message saying where it went |
| Text and a picture together | The text is pasted, as when copying from a web page or a spreadsheet | The picture |
| It cannot be saved | A notice with the reason, and the note is unchanged | A broken line in the note |
| Empty | Nothing new to see: a note with no pictures looks as it does today | A hint in the note |

## Where it is built

A plugin in this repository, `catalog/plugins/note-pictures`. Checked in the code of the helenite repository:

- The editor sends `editor-paste` and `editor-drop` to plugins first, and leaves the event alone if one handles it (`packages/obsidian-api/src/workspace/md-edit-view.ts`).
- `fileManager.getAvailablePathForAttachment` picks a free name in the right folder and makes the folder. `vault.createBinary` saves the file, and `fileManager.generateMarkdownLink` writes the link (`packages/obsidian-api/src/vault/`).
- Reading view already leaves a marked, empty place for each picture (`packages/markdown-render/src/render-inline.ts`). A plugin fills it with `registerMarkdownPostProcessor` and `vault.getResourcePath`.
- `vault.setConfig` saves the folder (`vault/vault-config.ts`).

The main risk is taking over a paste that was meant as text, which is why text wins.

## Not in the first version

Resizing, renaming from the note, shrinking large pictures, cleaning up unused ones, and embedded notes, PDF or video in Reading view.
