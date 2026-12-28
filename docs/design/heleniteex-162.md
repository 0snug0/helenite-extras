# Demo first

Until Helenite can be downloaded, the site leads with the demo, and Get Helenite answers what people ask before they install. **To approve it, move its ticket to Up next.**

## Why

- Home's main button, its closing card and the bar all say **Get Helenite**. They lead to a page that says "Not public yet", with two short cards and one button back to Features.
- The one thing a visitor can do today, the clickable demo, is the second button.
- The site never answers the usual questions. The docs do: what you need (`start/install`), Obsidian vaults (`help/obsidian`), and Windows and Linux.
- The bar still shows **Compare layout**, which was made for you to compare two looks (HELENITEEX-48). A visitor cannot know what it is for.

## What changes

- Home's main button is **Try the demo**, at the top and in the closing card.
- Get Helenite keeps its place in the bar, in the quiet style. Its page offers the demo and the docs, then four questions that open when clicked.
- **Compare layout** leaves the bar. Look A stays, and `look=b` still works in a link.
- When there is a public build, one value in the site's settings holds its address. The buttons then change back to **Get Helenite**, and the page gets **Download**.

```mockup
title: Get Helenite (click a question)
width: 900
height: 590
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><div class="hel-tabs" role="tablist"><button class="hel-tab" role="tab">Home</button><button class="hel-tab" role="tab">Demo</button><button class="hel-tab" role="tab">Features</button><button class="hel-tab" role="tab">Library</button><button class="hel-tab" role="tab">Changelog</button><button class="hel-tab" role="tab">Docs</button></div><button class="hel-button">Get Helenite</button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Get Helenite</h1><p class="hel-hero-lead">For Mac. Not public yet: the first public build is on its way.</p><div class="hel-hero-actions"><button class="hel-button is-primary mod-cta">Try the demo</button><button class="hel-button">Read the docs</button></div></section><section class="s-stack"><h2>Before you install</h2><div class="hel-card hel-disclosure is-open"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="true"><div class="hel-disclosure-heading"><div class="hel-card-title">What do I need?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body"><div class="s-text">A Mac, with Apple silicon or Intel. For agent sessions, at least one command-line agent of your own, such as Claude Code or Codex. You can write notes without one.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Can I use my Obsidian vault?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">Yes. It opens where it is, and Obsidian can still open the same folder. Plugins and themes are supported on a best-effort basis.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Where are my files?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">In a folder on your Mac, as plain markdown. Helenite does not sync them.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Does it run on Windows or Linux?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">No. The desktop app is for macOS.</div></div></div></section></div><script>for(const h of document.querySelectorAll('.hel-disclosure>.hel-card-head'))h.addEventListener('click',()=>{const c=h.parentElement,o=c.classList.toggle('is-open');h.setAttribute('aria-expanded',o);c.querySelector('.hel-card-body').hidden=!o})</script>
```

The first question starts open. Try the others.

```mockup
title: Get Helenite in a narrow pane
width: 380
height: 700
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><button class="hel-button is-icon clickable-icon" aria-label="Pages" title="Pages"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/></svg></span></button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Get Helenite</h1><p class="hel-hero-lead">For Mac. Not public yet: the first public build is on its way.</p><div class="hel-hero-actions"><button class="hel-button is-primary mod-cta">Try the demo</button><button class="hel-button">Read the docs</button></div></section><section class="s-stack"><h2>Before you install</h2><div class="hel-card hel-disclosure is-open"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="true"><div class="hel-disclosure-heading"><div class="hel-card-title">What do I need?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body"><div class="s-text">A Mac, with Apple silicon or Intel. For agent sessions, at least one command-line agent of your own, such as Claude Code or Codex. You can write notes without one.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Can I use my Obsidian vault?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">Yes. It opens where it is, and Obsidian can still open the same folder. Plugins and themes are supported on a best-effort basis.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Where are my files?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">In a folder on your Mac, as plain markdown. Helenite does not sync them.</div></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head" role="button" tabindex="0" aria-expanded="false"><div class="hel-disclosure-heading"><div class="hel-card-title">Does it run on Windows or Linux?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden><div class="s-text">No. The desktop app is for macOS.</div></div></div></section></div><script>for(const h of document.querySelectorAll('.hel-disclosure>.hel-card-head'))h.addEventListener('click',()=>{const c=h.parentElement,o=c.classList.toggle('is-open');h.setAttribute('aria-expanded',o);c.querySelector('.hel-card-body').hidden=!o})</script>
```

```mockup
title: The top of Home
width: 900
height: 300
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><div class="hel-tabs" role="tablist"><button class="hel-tab is-active" role="tab">Home</button><button class="hel-tab" role="tab">Demo</button><button class="hel-tab" role="tab">Features</button><button class="hel-tab" role="tab">Library</button><button class="hel-tab" role="tab">Changelog</button><button class="hel-tab" role="tab">Docs</button></div><button class="hel-button">Get Helenite</button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button is-primary mod-cta">Try the demo</button><button class="hel-button">See what it does</button></div></section></div>
```

Only the buttons change here. The intro video stays below them.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Main button | Try the demo, until there is a build | Get Helenite, which cannot be done yet |
| Get Helenite in the bar | Stays last, quiet until there is a build | Hiding it: people look for it there |
| Questions | On the Get Helenite page, first one open | A page of its own, or a long list on Home |
| Icon or text | Text: no icon says "try the demo" | |
| When empty | No address set: the page as drawn, with no dead Download button | A greyed-out Download |
| Compare layout | Removed from the bar | Keeping both looks on show |

## Where it is built

In this repository, in `packages/helenite-site-app`.

| Need | Where it is |
| --- | --- |
| The pages' words | `content/index.mdx` and `content/download.mdx` |
| The questions | `<Faq>` and `<Question>` in `src/site/sections.jsx`: they exist, and no page uses them |
| The bar's button | `action` in `content/site.json`, drawn in `src/site/SiteBar.jsx`. The quiet style is new |
| The switch for a public build | New: a value in `content/site.json`, read when the site is built |
| Compare layout | `tools` in `src/App.jsx` |

The end of the demo has a **Get Helenite** button too. It becomes **Read the docs** until there is a build.

## Not in the first version

- A waiting list or an email box: the site uses no network, and someone would have to run it.
- Prices and a release date: there are none to state.
- Removing look B's code.
