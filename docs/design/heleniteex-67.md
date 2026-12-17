# Website usage tracker: learning mode (HELENITEEX-67)

Step 6 of `docs/design/heleniteex-63.md`: for a site with no adapter, the user opts in, 100 samples are collected, a local scorer keeps the useful non-secret fields, the user reviews them and starts recording. Please approve the approach and the two screens below.

## Why

The tracker only knows Reddit. For every other site it records domain and time. Learning mode lets the user get per-item detail on a site without anyone writing an adapter, while never reading what they type or any private value.

## Approach (my pick)

**The extension samples structure only and parks it in the extension; at 100 it hands the samples to the plugin as one transient file; the plugin's pure scorer writes the profile and deletes the samples.**

| Decision | Pick | Other options and why not |
| --- | --- | --- |
| Where the scorer runs | In the plugin (as the ticket says), as pure functions in `catalog/plugins/website-usage/src/learn/`. The extension writes `Website Usage/learning/<domain>.samples.json` only when sampling ends, the plugin scores it, writes the profile, and deletes that file. | Scorer in the extension: the plugin could not show or test it, and two copies of the rules would drift. A localhost call: the plugin has no `net`. |
| Secrets | Two filters. The extension drops any value that looks like a secret before it stores a sample, so a secret never reaches the vault. The plugin scorer applies the same `looksSecret` check again (shared in `packages/usage-schema`). | One filter: a single missed pattern would leak. |
| Starting | **Learn this site** is a button in the extension popup (it needs a user click to ask the browser for that site's permission). The plugin shows progress and review and can stop or discard. | Start from the plugin: it cannot ask the browser for a site permission. |
| Permission | The extension adds `optional_host_permissions` and the `scripting` permission; learning registers a content script for that one site only after the user grants it. Nothing broader is requested. | A broad `<all_urls>` host permission: rejected, it breaks the "only sites you choose" promise. |
| Profile | `Website Usage/profiles/<domain>.json`, `status` is `review` then `active`. The extension records only `active` profiles, only fields with `enabled: true`. | Profile inside `_config.json`: one file would grow with every site. |

### What the extension samples (one sample = one page view or one click)

- **Page:** URL pattern (path with ids and numbers turned into `:id`, query *keys* only), page title, Open Graph and JSON-LD `@type` and headline/name, `h1`/`h2` text, `rel=author`, short labels (40 characters at most).
- **Click:** tag, role, `aria-label`, stable class names (hashed-looking ones skipped), and up to 5 nearby short visible labels.
- **Never:** field values, passwords, cookies, request or response bodies, typed text, anything inside `input`, `textarea`, `select`, `[contenteditable]` or a form, incognito. A click on one of those is not a sample.
- A sample is dropped whole if any value in it looks like a secret (email, long token, card number, JWT, long hex or base64).

### The scorer (deterministic, no network, no model)

Per candidate field, over the samples where its page type appears:

| Test | Rule (thresholds are constants in one file, tested) | Result |
| --- | --- | --- |
| Coverage | present in 60% or more of the samples that have its page type | else dropped, "rare" |
| Constant | one distinct value in 10 or more samples | dropped, "constant on every page" |
| Noise | value matches an id, uuid, long hex or base64, or is more than 40% digits and symbols | dropped, "changes on every load" |
| Secret | `looksSecret(value)` | dropped, "looks like a secret" |
| Long | longer than 80 characters | dropped, "too long" |
| Click | a click target seen 3 or more times with a short label, not constant on all pages | kept as an action |

The title is unique per page and is kept (it passes noise and is word-like); that is why "unique every time" alone is not a drop rule. The review shows reasons but never the sampled values.

### Recording

An `active` profile makes the extension write a new `t: 'item'` event (domain, day, URL pattern, and the enabled fields' values) into the normal `events-*.jsonl`. Values go through `looksSecret` again at write time. The site page lists these like Reddit posts: title line, field values on the sub line.

## What changes for them

1. In the extension popup on a site: **Learn this site** (graduation-cap icon) asks the browser for that site's permission, then adds the site to `learnSites` in `_config.json`.
2. In Helenite the overview lists the site with a **Learning** badge; its page shows progress (screen 1). Stopping early (pause icon) reviews what was gathered, if there are at least 20 samples, else it discards.
3. At 100 the badge turns to **Review** and the page shows the profile (screen 2). Toggle fields off, then **Start recording**, or the trash icon to discard.
4. After that the site is recorded like a detail site. **Relearn** and **Delete profile** are on the site page header and each asks to confirm (`ui.confirm`).

## Screens

Built from the existing site page (header with title, badge and icon buttons at the top right, one-line rows). Icon buttons carry tooltips; the one primary action is the last button, bottom right. Back and Forward walk overview, site, learning and review through `{page, domain}` state, as today.

### 1. Learning progress

```mockup
title: Learning progress
width: 560
height: 300
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Learning</span></div><button class="hel-button" aria-label="Stop learning and review" title="Stop learning and review"><i data-i="pause"></i></button><button class="hel-button" aria-label="Discard samples" title="Discard samples"><i data-i="trash"></i></button></div><div class="hel-callout" style="padding:var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m)">Collecting samples. At 100 the plugin works out what is useful and asks you to review it.<div class="hel-meter" style="margin-top:var(--size-4-2);height:8px;border-radius:4px;background:var(--background-modifier-border)"><div style="width:62%;height:8px;border-radius:4px;background:var(--interactive-accent)"></div></div><div class="sub" style="margin-top:var(--size-4-1)">62 of 100 samples · stays in the extension</div></div><div class="sub">Seen so far: 14 page types, 9 click targets. Never sampled: field values, passwords, cookies, text you type.</div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Learning progress (narrow)
width: 320
height: 320
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Learning</span></div><button class="hel-button" aria-label="Stop learning and review" title="Stop learning and review"><i data-i="pause"></i></button><button class="hel-button" aria-label="Discard samples" title="Discard samples"><i data-i="trash"></i></button></div><div class="hel-callout" style="padding:var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m)">Collecting samples. At 100 the plugin works out what is useful and asks you to review it.<div class="hel-meter" style="margin-top:var(--size-4-2);height:8px;border-radius:4px;background:var(--background-modifier-border)"><div style="width:62%;height:8px;border-radius:4px;background:var(--interactive-accent)"></div></div><div class="sub" style="margin-top:var(--size-4-1)">62 of 100 samples · stays in the extension</div></div><div class="sub">Seen so far: 14 page types, 9 click targets. Never sampled: field values, passwords, cookies, text you type.</div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

Look at: the icon-only pause (stop and review) and trash (discard), the one-line count, no values shown.

### 2. Profile review

```mockup
title: Learned profile review
width: 560
height: 470
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Review</span></div><button class="hel-button" aria-label="Discard profile" title="Discard profile"><i data-i="trash"></i></button></div><div class="sub">From 100 samples the plugin kept 5 of 21 things. Switch off anything you do not want recorded.</div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Kept</span> <span class="hel-list-group-count muted">5</span></div><div class="sr"><div class="grow"><div>Article section</div><div class="sub">URL /politics/… · 100%</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Page title</div><div class="sub">Page title · 100%</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Headline</div><div class="sub">h1 · 97%</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Byline</div><div class="sub">a[rel=author] · 88%</div></div><label class="hel-toggle"><input type="checkbox"><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Like button</div><div class="sub">click “Like” · 41 times</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head"><span class="hel-card-title">Dropped</span> <span class="hel-list-group-count muted">16</span></div></div><div class="foot"><button class="hel-button mod-cta">Start recording</button></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Learned profile review (narrow)
width: 320
height: 470
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Review</span></div><button class="hel-button" aria-label="Discard profile" title="Discard profile"><i data-i="trash"></i></button></div><div class="sub">From 100 samples the plugin kept 5 of 21 things. Switch off anything you do not want recorded.</div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Kept</span> <span class="hel-list-group-count muted">5</span></div><div class="sr"><div class="grow"><div>Page title</div><div class="sub">Page title · 100%</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Headline</div><div class="sub">h1 · 97%</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Byline</div><div class="sub">a[rel=author] · 88%</div></div><label class="hel-toggle"><input type="checkbox"><span class="hel-toggle-check"></span></label></div><div class="sr"><div class="grow"><div>Like button</div><div class="sub">click “Like” · 41 times</div></div><label class="hel-toggle"><input type="checkbox" checked><span class="hel-toggle-check"></span></label></div></div><div class="hel-card hel-disclosure"><div class="hel-card-head"><span class="hel-card-title">Dropped</span> <span class="hel-list-group-count muted">16</span></div></div><div class="foot"><button class="hel-button mod-cta">Start recording</button></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

Look at: Kept rows as name, source and coverage with a toggle; Dropped is collapsed with reasons inside; Start recording is the only text button.

When nothing is kept (the empty state):

```mockup
title: Review, nothing useful found
width: 560
height: 260
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Review</span></div><button class="hel-button" aria-label="Discard profile" title="Discard profile"><i data-i="trash"></i></button></div><div class="hel-empty" style="text-align:center;padding:var(--size-4-6) var(--size-4-2)">Nothing useful found.<div class="sub" style="margin-top:var(--size-4-2)">Every field was constant, noisy or looked like a secret. Nothing was recorded for this site.</div><div style="margin-top:var(--size-4-3)"><button class="hel-button mod-cta">Learn again</button></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

```mockup
title: Review, nothing useful found (narrow)
width: 320
height: 280
<style>.pane{display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-3)}.row{display:flex;align-items:center;gap:var(--size-4-2)}.grow{flex:1;min-width:0}.muted{color:var(--text-muted)}.sub{font-size:var(--font-ui-smaller);color:var(--text-muted)}.sr{display:flex;align-items:center;gap:var(--size-4-3);padding:var(--size-4-2) 0;border-bottom:1px solid var(--background-modifier-border)}.foot{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="pane"><div class="row"><div class="grow"><b>news.example.com</b> <span class="hel-badge">Review</span></div><button class="hel-button" aria-label="Discard profile" title="Discard profile"><i data-i="trash"></i></button></div><div class="hel-empty" style="text-align:center;padding:var(--size-4-6) var(--size-4-2)">Nothing useful found.<div class="sub" style="margin-top:var(--size-4-2)">Every field was constant, noisy or looked like a secret. Nothing was recorded for this site.</div><div style="margin-top:var(--size-4-3)"><button class="hel-button mod-cta">Learn again</button></div></div></div><script>
const P={pause:'<path d="M9 5v14M15 5v14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',alert:'<path d="M12 4l9 16H3zM12 10v4"/>'};
document.querySelectorAll('i[data-i]').forEach(e=>{e.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+P[e.dataset.i]+'</svg>';e.style.display='inline-flex'});
</script>
```

## Design-system parts

Reused: `ui.button` (icon-only with tooltip, primary text), `ui.badge`, `ui.callout`, `ui.meter` (progress), `ui.listGroup`, `ui.listRow` (dropped rows), `ui.disclosure` (Dropped), `ui.settings` rows with `ui.toggle` (Kept rows), `ui.emptyState`, `ui.confirm`, `ui.segmented`. **Missing: none.** The popup button uses the extension's own stylesheet, as the rest of the popup does.

## Decisions to lock

1. **Scorer in the plugin**, pure functions, the secret check shared in `usage-schema` and applied in both parts.
2. **Samples stay in the extension** until sampling ends; then one transient file in the vault that the plugin deletes after scoring.
3. **Start from the extension popup** (browser permission needs a click); the plugin shows progress and review.
4. **Per-site permission only** (`optional_host_permissions`, `scripting`); no broad host access.
5. **Placement:** header badge (Learning, Review), icon-only pause and trash at the top right, **Start recording** the one primary button at the bottom right; no New button.
6. **Lines:** one line per field (name, then a sub line), Dropped collapsed.
7. **Empty:** "Nothing useful found" with Learn again; zero samples shows no review.
8. **Thresholds:** 100 samples, 60% coverage, constant at 10 or more samples, minimum 20 to stop early.
9. **Chrome only**, as in 63.

## Steps

1. `packages/usage-schema`: `looksSecret`, `LearnProgress`, `Profile`, `Sample` types with parse/serialize; `learnSites` in `UsageConfig`; `t: 'item'` event; tests.
2. Plugin `src/learn/score.ts` (pure scorer) and `profile.ts` (read, write, toggle, delete), with fixture tests for constants, noise, secrets and the title case.
3. Extension: `sampler.ts` (page and click sampling with the never-list), per-site permission and content-script registration, progress file, samples file at 100, `profiles/` reader, `item` events; manifest changes; tests.
4. Plugin view: `learn` and `review` pages and their Back/Forward state, overview badges, site page Relearn and Delete profile.
5. Docs page update and the extension install steps.

## How to check

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`; the design check on the plugin.
- Scorer tests: a fixture of 100 samples keeps title, headline, byline and Like; drops cookie banner, session token, ad id.
- Load the extension, press Learn this site on a test site, confirm only that site's permission is asked, browse 100 samples, see the review, start recording, and see `item` lines in the day file. Grep the vault for the typed text of a form field: it must not appear anywhere, and `learning/*.samples.json` must be gone after review.
- `view_screenshot` of progress and review at normal and narrow width, light and dark, plus the empty state; Back and Forward walk the pages.

## Not doing

Firefox, expressing the Reddit adapter as a profile, free-form profile editing (toggle only), learning from incognito, any upload, an AI model in the scorer.
