# Docs: swipe back and forward with two fingers

Three small additions to the public docs for the swipe shipped in the app (HELENITE-854). **Approve the wording and where it goes.**

## Why

You can now swipe back and forward on a Mac, and the docs do not say so.

## The Web browser page

```mockup
title: Web browser, normal width
width: 900
height: 1100
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Ship / Web browser</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Web browser</div></div><div class="hel-card-body">
<p class="d-desc">A browser in your tabs that blocks ads, keeps your sign-ins…</p><h2>Browse in a tab</h2>
<p>…Inside a page these keys act on that tab: <code>Cmd+L</code> (address bar), <code>Cmd+F</code> (find), <code>Cmd+R</code> (reload), <code>Cmd+[</code> and <code>Cmd+]</code> (back and forward).</p>
<p>The tab's <strong>More options</strong> menu and the page's right-click menu hold the page commands…</p>
<h3>Swipe back and forward</h3>
<p>On a Mac, swipe two fingers sideways on the trackpad to go back or forward. It works in web pages, notes, <a>apps</a> and separate windows, on the pane under the pointer.</p>
<p>A round arrow comes in from the edge. Once it has the accent colour, let go to move the page. Pull back first and nothing happens. No arrow means there is no page that way.</p>
<ul><li>The way that moves the content right is Back, as in Chrome. With <strong>Natural scrolling</strong> on, that is fingers right; with it off, fingers left.</li>
<li>What can still scroll sideways scrolls first, such as a wide table or a long line in a text box. A page or app that uses the movement itself, such as a map or a board, keeps it. So does a frame of another site in a page.</li>
<li>It works with the cursor in a text box.</li>
<li>It follows <strong>Swipe between pages</strong> in System Settings → Trackpad. With three fingers chosen there, those work on the active tab.</li></ul>
<h2>Choose where links open</h2>
</div></div></div><div class="d-otp"><nav class="hel-toc"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">On this page</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Open it</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Browse in a tab</span></button></li><li><button class="hel-toc-item is-active" style="--hel-toc-depth:1"><span class="hel-toc-text">Swipe back and forward</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Choose where links open</span></button></li><li><button class="hel-toc-item" style="--hel-toc-depth:0"><span class="hel-toc-text">Use the right-click menu</span></button></li></ol></div></nav></div></div></div>
```

```mockup
title: Web browser, narrow
width: 380
height: 1380
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Ship / Web browser</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Web browser</div></div><div class="hel-card-body">
<p class="d-desc">A browser in your tabs that blocks ads, keeps your sign-ins…</p><h2>Browse in a tab</h2>
<p>…Inside a page these keys act on that tab: <code>Cmd+L</code> (address bar), <code>Cmd+F</code> (find), <code>Cmd+R</code> (reload), <code>Cmd+[</code> and <code>Cmd+]</code> (back and forward).</p>
<p>The tab's <strong>More options</strong> menu and the page's right-click menu hold the page commands…</p>
<h3>Swipe back and forward</h3>
<p>On a Mac, swipe two fingers sideways on the trackpad to go back or forward. It works in web pages, notes, <a>apps</a> and separate windows, on the pane under the pointer.</p>
<p>A round arrow comes in from the edge. Once it has the accent colour, let go to move the page. Pull back first and nothing happens. No arrow means there is no page that way.</p>
<ul><li>The way that moves the content right is Back, as in Chrome. With <strong>Natural scrolling</strong> on, that is fingers right; with it off, fingers left.</li>
<li>What can still scroll sideways scrolls first, such as a wide table or a long line in a text box. A page or app that uses the movement itself, such as a map or a board, keeps it. So does a frame of another site in a page.</li>
<li>It works with the cursor in a text box.</li>
<li>It follows <strong>Swipe between pages</strong> in System Settings → Trackpad. With three fingers chosen there, those work on the active tab.</li></ul>
<h2>Choose where links open</h2>
</div></div></div></div></div>
```

Look at the new **Swipe back and forward** part, between the tab commands and **Choose where links open**. It also appears under On this page.

## The App API page

```mockup
title: App API, normal width
width: 900
height: 520
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Build / App API</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">App API</div></div><div class="hel-card-body">
<h2>The view and its history</h2>
<p><code>api.view.page</code>, <code>api.view.onNavigate</code> and <code>api.view.onPlacement</code> (the table, unchanged)</p>
<p>Every app must report its screens with <code>api.view.page</code>. Never draw a Back button.</p>
<p>On a Mac, a two-finger swipe walks these screens too. An app that uses sideways movement itself keeps the swipe by calling <code>preventDefault()</code> on <code>wheel</code>, or with <code>overscroll-behavior-x: contain</code> or <code>none</code> in its CSS. See <a>Swipe back and forward</a>.</p>
<h2>Notes and files</h2>
</div></div></div></div></div>
```

```mockup
title: App API, narrow
width: 380
height: 660
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Build / App API</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">App API</div></div><div class="hel-card-body">
<h2>The view and its history</h2>
<p><code>api.view.page</code>, <code>api.view.onNavigate</code> and <code>api.view.onPlacement</code> (the table, unchanged)</p>
<p>Every app must report its screens with <code>api.view.page</code>. Never draw a Back button.</p>
<p>On a Mac, a two-finger swipe walks these screens too. An app that uses sideways movement itself keeps the swipe by calling <code>preventDefault()</code> on <code>wheel</code>, or with <code>overscroll-behavior-x: contain</code> or <code>none</code> in its CSS. See <a>Swipe back and forward</a>.</p>
<h2>Notes and files</h2>
</div></div></div></div></div>
```

One new paragraph for app authors, under the existing Back and Forward rule.

## The changelog

```mockup
title: Changelog, normal width
width: 900
height: 420
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Start / Changelog</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Changelog</div></div><div class="hel-card-body">
<p class="d-desc">What changed in Helenite, newest first.</p><p>Each entry is a day. The newest is at the top.</p>
<h2>28 December 2026</h2>
<ul><li><strong>Write.</strong> On a Mac, swipe two fingers sideways to go back or forward in web pages, notes and apps. See <a>Web browser</a>.</li></ul>
<h2>27 December 2026</h2>
<ul><li><strong>Build.</strong> In Helenite Docs, click a picture to see it large…</li></ul>
</div></div></div></div></div>
```

```mockup
title: Changelog, narrow
width: 380
height: 520
<style>
.d{container-type:inline-size;background:var(--background-primary);color:var(--text-normal);padding:var(--size-4-3)}
.d-cols{display:flex;gap:var(--size-4-4);align-items:flex-start;justify-content:center}
.d-page{flex:1 1 0;min-width:0;max-width:var(--file-line-width,700px)}
.d-crumbs{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.d .hel-card-body :is(h2,h3){font-size:var(--font-ui-large);margin-block:var(--size-4-4) var(--size-4-2)}
.d .hel-card-body h3{font-size:var(--font-ui-medium)}
.d .hel-card-body a{color:var(--text-accent);text-decoration:underline}
.d-desc{color:var(--text-muted);margin-top:0}
.d-otp{flex:0 0 180px}
</style>
<div class="d"><div class="d-cols"><div class="d-page"><div class="d-crumbs">Start / Changelog</div>
<div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">Changelog</div></div><div class="hel-card-body">
<p class="d-desc">What changed in Helenite, newest first.</p><p>Each entry is a day. The newest is at the top.</p>
<h2>28 December 2026</h2>
<ul><li><strong>Write.</strong> On a Mac, swipe two fingers sideways to go back or forward in web pages, notes and apps. See <a>Web browser</a>.</li></ul>
<h2>27 December 2026</h2>
<ul><li><strong>Build.</strong> In Helenite Docs, click a picture to see it large…</li></ul>
</div></div></div></div></div>
```

One new day with one line.

## Decisions

| Question | Choice | Why |
|---|---|---|
| Where on the Web browser page | A third-level heading, **Swipe back and forward**, at the end of **Browse in a tab** | It can be linked to and shows under On this page. A paragraph could not. |
| Where the app authors' note goes | App API, under **The view and its history** | That section already holds the Back and Forward rule. The Micro-apps page is for people using apps. |
| Icon or text, pictures | Text only, no screenshot or animation | The arrow shows only during a swipe, so a still picture would add little. |
| One line or several | Two short paragraphs and four bullets; one paragraph for authors; one changelog line | Each limit is its own bullet, so it is easy to scan. |
| Changelog area | **Write.** | It is about moving around the app. |
| What shows when empty | Nothing to add: these are fixed pages | The page itself says what no arrow means. |

No new controls. The pages use the docs renderer's existing parts: `ui.card` (prose), `ui.toc` and `ui.breadcrumbs`. No part is missing.

## Not doing

- No change to the app, the docs renderer or the Micro-apps page.
- How the swipe works inside (it is in the app repository's `docs/browser.md`).

## For the build

Files:

- `docs/site/ship/browser.mdx`: add the `###` part before `## Choose where links open`, with the text drawn above. **apps** links to `/build/apps`.
- `docs/site/build/app-api.mdx`: add the paragraph after "Never draw a Back button." The link goes to `/ship/browser#swipe-back-and-forward`.
- `docs/site/start/changelog.mdx`: add the line under the day it is built (new heading if needed), ending `See [Web browser](/ship/browser#swipe-back-and-forward).`

Check:

- `pnpm build` and `pnpm test` pass (the docs build and the link test).
- Open the three pages in Helenite Docs at normal and narrow width, light and dark: the heading is under On this page, both new links land on it, and nothing is cut off.
- Do not commit built files.
