# Docs: Install several, and where a new plugin is turned on

Two changes to the Community plugins page, "Install a plugin" (HELENITEEX-147). Approve the text below.

## Why

Install several shipped in the app (HELENITE-768) and the page does not mention it. Step 4 also sends you to a button that answers "Turn X on in Settings first" for a new plugin.

## The page after the change

```mockup
title: The section, normal width
width: 760
height: 860
<style>.pg{padding:var(--size-4-4) var(--size-4-6);max-width:700px;margin:0 auto}.pg h2{margin-top:0}</style>
<div class="pg markdown-rendered">
<h2>Install a plugin</h2>
<ol>
<li>Open the browser and stay on <strong>Plugins</strong>. Type in <strong>Filter plugins</strong> to narrow the list.</li>
<li>Read the badge on the row. It is Helenite's compatibility status: <strong>Works</strong>, <strong>Partly works</strong>, <strong>Known issues</strong>, <strong>Native version</strong> or <strong>Untested</strong>.</li>
<li>Click <strong>Install</strong>. A dialog names the source repository and the status, and warns that a plugin is full-trust code. Click <strong>Install plugin</strong>.</li>
<li>Turn it on in <strong>Settings → Plugins</strong>, under <strong>Community</strong>. Under <strong>This project</strong> it runs in this vault only; under <strong>You</strong>, in every vault. Helenite asks once more before a community plugin runs for the first time. In a project window, the row's <strong>Turn on in this project</strong> button cannot do this for a new plugin: it answers <em>Turn X on in Settings first</em>.</li>
</ol>
<p>(The paragraphs about the download check, Installed and installing by hand stay as they are.)</p>
<h3>Install several</h3>
<p>To add more than one plugin at once:</p>
<ol>
<li>On the <strong>Plugins</strong> tab, click the checklist icon right of the filter (<strong>Install several</strong>). The list opens in the Settings window, under <strong>This project → Plugins</strong>.</li>
<li>Tick the plugins you want. Nothing is ticked at the start.</li>
<li>Click <strong>Install 4 and turn on</strong> (the number follows your ticks). Each plugin is downloaded, checked and turned on in this project. One warning on the dialog covers them all.</li>
</ol>
<p>The list holds Official plugins only: not installed yet, with no failed check and naming no permissions. A plugin that names permissions is installed from its own row, so you see what it asks for.</p>
<p>If one fails, the others still install. The dialog stays open with the failed one ticked and the reason shown; click the button again to retry. The icon is hidden when there is nothing left to offer or the registry cannot be read.</p>
</div>
```

Read step 4 and the new "Install several" part. The drawing uses Helenite's styles; the docs site has its own, with the same text and order.

```mockup
title: Narrow: the steps
width: 380
height: 820
<style>.pg{padding:var(--size-4-4) var(--size-4-6);max-width:700px;margin:0 auto}.pg h2{margin-top:0}</style>
<div class="pg markdown-rendered">
<h2>Install a plugin</h2>
<ol>
<li>Open the browser and stay on <strong>Plugins</strong>. Type in <strong>Filter plugins</strong> to narrow the list.</li>
<li>Read the badge on the row. It is Helenite's compatibility status: <strong>Works</strong>, <strong>Partly works</strong>, <strong>Known issues</strong>, <strong>Native version</strong> or <strong>Untested</strong>.</li>
<li>Click <strong>Install</strong>. A dialog names the source repository and the status, and warns that a plugin is full-trust code. Click <strong>Install plugin</strong>.</li>
<li>Turn it on in <strong>Settings → Plugins</strong>, under <strong>Community</strong>. Under <strong>This project</strong> it runs in this vault only; under <strong>You</strong>, in every vault. Helenite asks once more before a community plugin runs for the first time. In a project window, the row's <strong>Turn on in this project</strong> button cannot do this for a new plugin: it answers <em>Turn X on in Settings first</em>.</li>
</ol>
<p>(The paragraphs about the download check, Installed and installing by hand stay as they are.)</p>
</div>
```

```mockup
title: Narrow: the new part
width: 380
height: 820
<style>.pg{padding:var(--size-4-4) var(--size-4-6);max-width:700px;margin:0 auto}.pg h2{margin-top:0}</style>
<div class="pg markdown-rendered">
<h3>Install several</h3>
<p>To add more than one plugin at once:</p>
<ol>
<li>On the <strong>Plugins</strong> tab, click the checklist icon right of the filter (<strong>Install several</strong>). The list opens in the Settings window, under <strong>This project → Plugins</strong>.</li>
<li>Tick the plugins you want. Nothing is ticked at the start.</li>
<li>Click <strong>Install 4 and turn on</strong> (the number follows your ticks). Each plugin is downloaded, checked and turned on in this project. One warning on the dialog covers them all.</li>
</ol>
<p>The list holds Official plugins only: not installed yet, with no failed check and naming no permissions. A plugin that names permissions is installed from its own row, so you see what it asks for.</p>
<p>If one fails, the others still install. The dialog stays open with the failed one ticked and the reason shown; click the button again to retry. The icon is hidden when there is nothing left to offer or the registry cannot be read.</p>
</div>
```

It is plain headings, lists and paragraphs, so it only wraps.

## Decisions

| To lock | Choice | Instead of |
|---|---|---|
| Placement | An "Install several" heading (`###`) at the end of "Install a plugin", so it can be linked to | A bullet under the steps, or its own page section |
| Icon or text | "the checklist icon" plus the tooltip name in bold | An image of the icon |
| One line or several | Three numbered steps, then two short paragraphs | One long paragraph |
| What shows when empty | One sentence: the icon is hidden with nothing to offer or no registry | Not mentioning it |
| Step 4 | Send to Settings, and say what the row's button answers | Saying nothing about the button, which you will still see |
| Screenshot | Retake `community-plugins.png` so it shows the new icon; no picture of the dialog | Leaving the old picture, or adding a second |

No `ui.*` parts are used or missing: no app screen changes.

## Plan

1. In `docs/site/write/community-plugins.mdx`, replace step 4 and add the `### Install several` part as drawn, after the "To install by hand" paragraph.
2. In a hidden test copy (`scratch_open`), install one plugin with no permissions and turn it on from Settings. Keep "Helenite asks once more" only if it does ask; check the button's answer in a project window.
3. Retake the screenshot with the `write/community-plugins` shot (`scripts/docs-screenshots/README.md`). If it cannot run, keep the old image and say so.

## Check

- The new text matches `plugins/core-plugin-browser/src/several-dialog.ts` and `several.ts` in the Helenite app (read 2026-12-25, pull request 851).
- `pnpm test` and `pnpm check:size` pass, and the `.mdx` still has valid front matter and tags.

## Not doing

No app changes, and no change to the other sections of the page.
