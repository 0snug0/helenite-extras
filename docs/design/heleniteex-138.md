# Fold headings

Fold a section of a note under its heading, so a long plan shows only the parts you are deciding on. **To approve it, move its ticket to Up next.**

## Why

Agents write long plans and designs, and you read them in reading view. "Headings and lists cannot be folded" (`docs/site/write/editor.mdx`, Limits), so a part you have finished with stays in the way. Outline (HELENITEEX-115) jumps between headings, and left folding out of its first version.

Helenite's editor can already work out which lines belong to a heading. Nothing turns that on, and no button or command uses it.

## What changes

- Point at a heading and an arrow shows to its left. Click it to fold the section, and again to unfold it.
- A folded heading keeps its arrow and ends with "…".
- It works while reading and while editing, in both editing modes.
- The note's ⋮ menu and the command palette get **Fold all headings** and **Unfold all headings**.
- The file never changes. Folding is only how your tab shows it.

```mockup
title: A plan with three sections folded (click the arrows)
width: 760
height: 590
<style>
.pg .markdown-preview-view{padding:var(--size-4-2) var(--size-4-8);max-width:700px;margin:0 auto}
.pg :is(h2,h3){position:relative}
.pg .fd.hel-button{position:absolute;inset-inline-end:calc(100% + var(--size-2-1));top:0;font-size:inherit;line-height:inherit;width:var(--size-4-6);min-width:0;height:1lh;padding:0;opacity:0}
.fd svg{width:var(--icon-s);height:var(--icon-s)}
.pg :is(h2:hover,h3:hover,.is-folded,.show)>.fd.hel-button,.pg .fd.hel-button:focus-visible{opacity:1}
.is-folded::after{content:"…";color:var(--text-faint);margin-inline-start:var(--size-4-1)}
</style><div class="pg"><div class="markdown-preview-view markdown-rendered" id="note">
<h1>Move the garden site</h1>
<p>What has to happen before the old address goes away.</p><h2 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>What stays the same</h2><p>Every page keeps its address. The planting calendar and the photo pages are copied as they are.</p>
<ul><li>Opening hours</li><li>The seed list</li></ul><h2 class="show"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Steps</h2><p>Three steps, in this order.</p><h3 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Copy the pictures</h3><p>About 400 files. The copy takes ten minutes and can be stopped.</p><h3 class=""><button class="fd hel-button clickable-icon is-icon" type="button"></button>Point the address at the new site</h3><p>Do this in the evening: some visitors see the old site for an hour.</p><h2 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Questions for the club</h2><p>Who answers the contact form while we move?</p><p>Do we keep the guest book?</p>
</div></div>
<script>
const D='<svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',R='<svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
const lv=(e)=>/^H[1-6]$/.test(e.tagName)?+e.tagName[1]:9;
const draw=()=>{let cut=0;for(const e of note.children){const l=lv(e);if(cut&&l<=cut)cut=0;e.hidden=!!cut;const b=e.querySelector(':scope>.fd');if(!b)continue;const f=e.classList.contains('is-folded');b.innerHTML=f?R:D;const t=f?'Unfold':'Fold';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',String(!f));if(f&&!cut)cut=l;}};
for(const b of note.querySelectorAll('.fd'))b.addEventListener('click',()=>{b.parentElement.classList.toggle('is-folded');draw();});
draw();
</script>
```

Point at any heading to see its arrow. "Steps" shows how the arrow looks then.

```mockup
title: The same note in a narrow pane
width: 380
height: 790
<style>
.pg .markdown-preview-view{padding:var(--size-4-2) var(--size-4-8);max-width:700px;margin:0 auto}
.pg :is(h2,h3){position:relative}
.pg .fd.hel-button{position:absolute;inset-inline-end:calc(100% + var(--size-2-1));top:0;font-size:inherit;line-height:inherit;width:var(--size-4-6);min-width:0;height:1lh;padding:0;opacity:0}
.fd svg{width:var(--icon-s);height:var(--icon-s)}
.pg :is(h2:hover,h3:hover,.is-folded,.show)>.fd.hel-button,.pg .fd.hel-button:focus-visible{opacity:1}
.is-folded::after{content:"…";color:var(--text-faint);margin-inline-start:var(--size-4-1)}
</style><div class="pg"><div class="markdown-preview-view markdown-rendered" id="note">
<h1>Move the garden site</h1>
<p>What has to happen before the old address goes away.</p><h2 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>What stays the same</h2><p>Every page keeps its address. The planting calendar and the photo pages are copied as they are.</p>
<ul><li>Opening hours</li><li>The seed list</li></ul><h2 class="show"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Steps</h2><p>Three steps, in this order.</p><h3 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Copy the pictures</h3><p>About 400 files. The copy takes ten minutes and can be stopped.</p><h3 class=""><button class="fd hel-button clickable-icon is-icon" type="button"></button>Point the address at the new site</h3><p>Do this in the evening: some visitors see the old site for an hour.</p><h2 class="is-folded"><button class="fd hel-button clickable-icon is-icon" type="button"></button>Questions for the club</h2><p>Who answers the contact form while we move?</p><p>Do we keep the guest book?</p>
</div></div>
<script>
const D='<svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',R='<svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
const lv=(e)=>/^H[1-6]$/.test(e.tagName)?+e.tagName[1]:9;
const draw=()=>{let cut=0;for(const e of note.children){const l=lv(e);if(cut&&l<=cut)cut=0;e.hidden=!!cut;const b=e.querySelector(':scope>.fd');if(!b)continue;const f=e.classList.contains('is-folded');b.innerHTML=f?R:D;const t=f?'Unfold':'Fold';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',String(!f));if(f&&!cut)cut=l;}};
for(const b of note.querySelectorAll('.fd'))b.addEventListener('click',()=>{b.parentElement.classList.toggle('is-folded');draw();});
draw();
</script>
```

The arrow sits in the note's own margin, so the text does not move at any width.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Left of the heading, in the margin | After the heading, where it moves with the length of the text |
| Icon or text | `chevron-down` open, `chevron-right` folded, tooltips "Fold" and "Unfold" | Words |
| When the arrow shows | On hover and keyboard focus. Always on a folded heading | Always on every heading |
| What folds | All up to the next heading of the same or a higher level | Only the text before the next heading of any level |
| Fold all | Folds every heading except a single title at the top | Folding the title too, which leaves one line |
| Going to a folded place | Outline, search, Find in note and links unfold what hides it | Landing on nothing |
| How long it lasts | Until the tab closes, also when an agent changes the note meanwhile | Saved with the note, where it would show up as a change |
| Empty section | No arrow | An arrow that does nothing |

## Where it is built

A plugin in this repository, `catalog/plugins/fold-headings`. Checked in the code of the helenite repository:

- **Reading view** draws each block as a child of `.markdown-preview-sizer` (`packages/markdown-render/src/render.ts`), and draws them all again when the file changes. The plugin hides the blocks after a heading, and does it again after each redraw. `catalog/plugins/outline/src/place.ts` already finds the note's own headings and hears redraws this way.
- **The editor** loads what plugins add with `registerEditorExtension`, and shares `@codemirror/language`, which does the folding (`apps/desktop/src/renderer/host-require.ts`). The app's own rule for what a heading holds, `markdownFolding` in `packages/obsidian-api/src/workspace/md-folding.ts`, is not in the editor's list of extensions, so the plugin brings its own.
- The ⋮ menu calls `file-menu`, as in `packages/obsidian-api/src/workspace/views.ts`.

The main risk is a jump into a folded section: reading view measures where a line is drawn, and a hidden line has no place.

## Not in the first version

Folding lists, folding in a document opened from a ticket, "fold to level 2", and remembering folds after the tab closes.
