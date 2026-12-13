# HELENITEEX-34: publish sites and apps online

Publish a site or vault app from Helenite to `name-user.helenite.app` (or your domain), public or invite-only, and it stays up while your computer is off. **Approved.** Published sites go on `helenite.app`; this replaces the ticket's `app.helenite.com`.

## Decisions to lock

| # | Decision | Pick |
|---|---|---|
| 1 | Where to build | **Extend the relay and Settings → Publishing Helenite already has.** No second publishing system. |
| 2 | Address | `$name-$user.<root>`, name defaults to the vault's name. One host per publication, so each is its own browser origin. |
| 3 | Root domain | `helenite.app` (your choice). One setting in code. |
| 4 | Usernames | No hyphens any more, so the last hyphen always splits name from user and nobody can take a host ending in your name. |
| 5 | What goes online (your privacy) | The app's files, plus a read-only copy of the notes its `vault.read` names. The form lists them first. Helenite's storage can read them (encrypted at rest, not end to end). |
| 6 | What a hosted app can do | Read the copy; keep `store` in the visitor's browser. No note writes, secrets, `net.fetch` or agents. |
| 7 | Backend apps | Deferred. The bundle has a `backend` field and upload refuses it for now. |
| 8 | Vault notes | Stay "This computer" for now. Hosted is apps and sites. |
| 9 | Tiers (placeholder numbers) | Free: 1 site, 100 MB, 100,000 requests a month, 5 invited. Plan ($6): 10 sites, 1 GB, 1,000,000 requests, custom domains. |
| 10 | Placement | A **Served from** choice in the existing Publish an app form. No new header button. |
| 11 | Row actions | Icons only: Publish changes, Copy link, `...` (Open as me, Who can see it, Deployments, Stop publishing). |
| 12 | Lines and empty | One row per publication, state as a colored dot. Deployments empty: "Nothing published yet." |

## 1. Engineering review

**What exists** (the Helenite app repository, not this one):

- `services/relay`: a Cloudflare Worker with Durable Objects. It gives `<username>.helenite.app/<slug>` by forwarding to your laptop, claims usernames, and has a Stripe plan with custom domains. Production is not switched on.
- `packages/publish` and `plugins/core-publish`: the local server and Settings → Publishing (publish an app, invite people, Google sign-in).
- In this repository: `create-helenite --template app-site` with `build:web` already writes a static site and a web shim (`templates/web`).

**The gap** is only "up while the laptop is off": storage, upload, and sign-in at the edge. `docs/monetization.md` calls this Cloud.

**Approach (picked):** the same Worker gets an R2 bucket. A host with a hyphen (`reading-eric`) is a hosted site; one without (`eric`) keeps forwarding to the laptop.

| Option | For | Against |
|---|---|---|
| **Extend `services/relay`** (picked) | One account, token, plan, domain flow and UI. | The relay now stores content. |
| A new Routing Worker beside it | Clean separation. | Duplicates accounts, billing, custom hostnames. |
| Static hosts (Pages, Netlify) | Nothing to run. | No namespace, invites or tiers of our own. |

**How it works**

- **Bundle:** `helenite-deploy.json` (version, `spaFallback`, headers, `backend: null`, each file's path, size, sha256) plus the files. Sites use `build:web` output; vault apps get `index.html`, the web shim, `view.js`, `view.css` and `data.json` (the note copy).
- **Upload:** send the manifest; the relay answers which hashes it lacks; upload those; activate. A version is immutable, so activate and rollback move one pointer. The last 10 are kept.
- **Serving:** Worker → the user's Durable Object (site, visibility, quota) → session check → R2. Unknown paths serve `index.html` when `spaFallback`.
- **Sign-in:** invite links and Google (one callback at `auth.<root>`, since Google allows no wildcard). Session cookie is `__Host-`, HttpOnly. The laptop sends invite hashes and emails on publish and whenever People changes, so removing someone signs them out.
- **Custom domains:** the existing Cloudflare for SaaS flow; a domain now also says which hosted site it serves.
- **Preview:** a throwaway localhost server over the same bundle.

**Risks**

| Risk | Handling |
|---|---|
| `*.app.helenite.com` is two levels deep: Cloudflare's free certificate does not cover it (about $10 a month extra). helenite.com is also a live jewelry shop's site. | Settled: sites go on `helenite.app`, one level deep, so the free certificate covers them. |
| `helenite.app`, which the relay assumes, does not appear to be registered. | You buy it before launch. |
| Public hosting invites phishing. | An owner blocklist that takes a host down at once, a report link, the root on the Public Suffix List. |
| Private notes uploaded by accident. | Only declared `vault.read` paths, listed before publishing; config folders and dotfiles never. |
| Cost growth. | Per-plan caps; file ≤ 25 MB. |
| The code spans two repositories. | Web shim and docs land here (merged first); relay, bundler and UI land in the app repository. Each task says which. |

**Split:** the bundle and wire types first, then hosting, then access and tiers, then the UI, then launch docs.

## 2. Design

### Settings → Publishing

```mockup
title: Settings → Publishing (normal)
width: 640
height: 340
<div class="vertical-tab-content"><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Account</div><div class="setting-item-description">eric.helenite.app · Free plan · 1 of 1 hosted sites · 12 of 100 MB</div></div><div class="setting-item-control"><button class="hel-button ">Get a plan</button></div></div><div class="setting-item setting-item-heading "><div class="setting-item-info"><div class="setting-item-name">Published</div></div><div class="setting-item-control"><button class="hel-button ">Publish remote apps</button><button class="hel-button ">Publish an app</button><button class="hel-button mod-cta">Publish this vault</button></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> Reading list</div><div class="setting-item-description">Hosted by Helenite · Anyone · reading-eric.helenite.app · version 4, 2 h ago</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Publish changes" title="Publish changes"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Copy link" title="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="More" title="More"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Garden</div><div class="setting-item-description">Notes in Projects · Everyone you invited · eric.helenite.app/garden</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Who can see it" title="Who can see it"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Copy link" title="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Open as me" title="Open as me"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Stop publishing" title="Stop publishing"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></div></div></div></div>
```

```mockup
title: Settings → Publishing (narrow)
width: 360
height: 520
<style>.setting-item{flex-wrap:wrap;row-gap:8px}.setting-item>.setting-item-info{flex:1 1 100%}.setting-item>.setting-item-control{flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;min-width:0}.hel-segmented{flex-wrap:wrap;max-width:100%}.setting-item-description{overflow-wrap:anywhere}</style><div class="vertical-tab-content"><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Account</div><div class="setting-item-description">eric.helenite.app · Free plan · 1 of 1 hosted sites · 12 of 100 MB</div></div><div class="setting-item-control"><button class="hel-button ">Get a plan</button></div></div><div class="setting-item setting-item-heading "><div class="setting-item-info"><div class="setting-item-name">Published</div></div><div class="setting-item-control"><button class="hel-button ">Publish remote apps</button><button class="hel-button ">Publish an app</button><button class="hel-button mod-cta">Publish this vault</button></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> Reading list</div><div class="setting-item-description">Hosted by Helenite · Anyone · reading-eric.helenite.app · version 4, 2 h ago</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Publish changes" title="Publish changes"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Copy link" title="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="More" title="More"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Garden</div><div class="setting-item-description">Notes in Projects · Everyone you invited · eric.helenite.app/garden</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Who can see it" title="Who can see it"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Copy link" title="Copy link"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Open as me" title="Open as me"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Stop publishing" title="Stop publishing"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></div></div></div></div>
```

Look at: the hosted row has a status dot and three icons; the other rows do not change.

Publishing changes shows "Uploading 12 of 38" in the row's description with an amber dot. A failure is a red dot and the reason; the old version stays live. While loading, `ui.loadingState`. With nothing published, today's "Nothing is published yet." stays.

### Publish form

```mockup
title: Publish an app, served by Helenite (normal)
width: 640
height: 500
<div class="vertical-tab-content"><h2 class="modal-title">Publish an app</h2><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">App</div><div class="setting-item-description">It runs for visitors with the permissions you gave it.</div></div><div class="setting-item-control"><select class="dropdown"><option>Reading list</option></select></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Served from</div><div class="setting-item-description">Helenite keeps a copy online, so it works while your computer is off. Visitors can only read.</div></div><div class="setting-item-control"><div class="hel-segmented"><button class="hel-segment" aria-pressed="false">This computer</button><button class="hel-segment" aria-pressed="true">Helenite</button></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Name</div><div class="setting-item-description">Its address: reading-eric.helenite.app</div></div><div class="setting-item-control"><input type="text" value="reading" placeholder=""></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Who can see it</div><div class="setting-item-description">You can always open it yourself.</div></div><div class="setting-item-control"><div class="hel-segmented"><button class="hel-segment" aria-pressed="true">Anyone</button><button class="hel-segment" aria-pressed="false">Everyone I invited</button><button class="hel-segment" aria-pressed="false">Chosen people</button><button class="hel-segment" aria-pressed="false">Only me</button></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">What is uploaded</div><div class="setting-item-description">The app and 23 notes in Books/. Anyone with the link can read them.</div></div><div class="setting-item-control"><button class="hel-button ">Show files</button></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"></div></div><div class="setting-item-control"><button class="hel-button clickable-icon" aria-label="Preview in browser" title="Preview in browser"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button><button class="hel-button ">Cancel</button><button class="hel-button mod-cta">Publish</button></div></div></div>
```

```mockup
title: Publish an app, served by Helenite (narrow)
width: 360
height: 720
<style>.setting-item{flex-wrap:wrap;row-gap:8px}.setting-item>.setting-item-info{flex:1 1 100%}.setting-item>.setting-item-control{flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;min-width:0}.hel-segmented{flex-wrap:wrap;max-width:100%}.setting-item-description{overflow-wrap:anywhere}</style><div class="vertical-tab-content"><h2 class="modal-title">Publish an app</h2><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">App</div><div class="setting-item-description">It runs for visitors with the permissions you gave it.</div></div><div class="setting-item-control"><select class="dropdown"><option>Reading list</option></select></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Served from</div><div class="setting-item-description">Helenite keeps a copy online, so it works while your computer is off. Visitors can only read.</div></div><div class="setting-item-control"><div class="hel-segmented"><button class="hel-segment" aria-pressed="false">This computer</button><button class="hel-segment" aria-pressed="true">Helenite</button></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Name</div><div class="setting-item-description">Its address: reading-eric.helenite.app</div></div><div class="setting-item-control"><input type="text" value="reading" placeholder=""></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Who can see it</div><div class="setting-item-description">You can always open it yourself.</div></div><div class="setting-item-control"><div class="hel-segmented"><button class="hel-segment" aria-pressed="true">Anyone</button><button class="hel-segment" aria-pressed="false">Everyone I invited</button><button class="hel-segment" aria-pressed="false">Chosen people</button><button class="hel-segment" aria-pressed="false">Only me</button></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">What is uploaded</div><div class="setting-item-description">The app and 23 notes in Books/. Anyone with the link can read them.</div></div><div class="setting-item-control"><button class="hel-button ">Show files</button></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"></div></div><div class="setting-item-control"><button class="hel-button clickable-icon" aria-label="Preview in browser" title="Preview in browser"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button><button class="hel-button ">Cancel</button><button class="hel-button mod-cta">Publish</button></div></div></div>
```

Choosing "This computer" shows the form as it is today.

### Deployments

```mockup
title: Deployments (from the row’s ... menu) (normal)
width: 640
height: 320
<div class="vertical-tab-content"><h2 class="modal-title">Deployments: Reading list</h2><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> Version 4</div><div class="setting-item-description">Today 10:41 · 38 files · 12 MB · live</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-danger" role="img" aria-label="Failed" title="Failed"></span> Upload failed</div><div class="setting-item-description">Today 10:30 · Over the 100 MB limit: the files are 140 MB.</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-default" role="img" aria-label="Kept" title="Kept"></span> Version 3</div><div class="setting-item-description">10 Dec · 37 files · 12 MB</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Roll back to this version" title="Roll back to this version"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-default" role="img" aria-label="Kept" title="Kept"></span> Version 2</div><div class="setting-item-description">8 Dec · 35 files · 11 MB</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Roll back to this version" title="Roll back to this version"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5"/></svg></div></div></div></div>
```

```mockup
title: Deployments (from the row’s ... menu) (narrow)
width: 360
height: 440
<style>.setting-item{flex-wrap:wrap;row-gap:8px}.setting-item>.setting-item-info{flex:1 1 100%}.setting-item>.setting-item-control{flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;min-width:0}.hel-segmented{flex-wrap:wrap;max-width:100%}.setting-item-description{overflow-wrap:anywhere}</style><div class="vertical-tab-content"><h2 class="modal-title">Deployments: Reading list</h2><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> Version 4</div><div class="setting-item-description">Today 10:41 · 38 files · 12 MB · live</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-danger" role="img" aria-label="Failed" title="Failed"></span> Upload failed</div><div class="setting-item-description">Today 10:30 · Over the 100 MB limit: the files are 140 MB.</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-default" role="img" aria-label="Kept" title="Kept"></span> Version 3</div><div class="setting-item-description">10 Dec · 37 files · 12 MB</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Roll back to this version" title="Roll back to this version"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-default" role="img" aria-label="Kept" title="Kept"></span> Version 2</div><div class="setting-item-description">8 Dec · 35 files · 11 MB</div></div><div class="setting-item-control"><div class="clickable-icon extra-setting-button" aria-label="Roll back to this version" title="Roll back to this version"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5"/></svg></div></div></div></div>
```

```mockup
title: Deployments, nothing published yet (normal)
width: 640
height: 110
<div class="vertical-tab-content"><h2 class="modal-title">Deployments: Reading list</h2><div class="hel-empty">Nothing published yet.</div></div>
```

```mockup
title: Deployments, nothing published yet (narrow)
width: 360
height: 120
<style>.setting-item{flex-wrap:wrap;row-gap:8px}.setting-item>.setting-item-info{flex:1 1 100%}.setting-item>.setting-item-control{flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;min-width:0}.hel-segmented{flex-wrap:wrap;max-width:100%}.setting-item-description{overflow-wrap:anywhere}</style><div class="vertical-tab-content"><h2 class="modal-title">Deployments: Reading list</h2><div class="hel-empty">Nothing published yet.</div></div>
```

### Domain

```mockup
title: Domain: each domain says what it serves (normal)
width: 640
height: 220
<div class="vertical-tab-content"><h2 class="modal-title">Domain</h2><div class="setting-item setting-item-heading "><div class="setting-item-info"><div class="setting-item-name">Custom domains</div><div class="setting-item-description">Use your own domain, like notes.example.com.</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> books.example.com</div><div class="setting-item-description">Live.</div></div><div class="setting-item-control"><select class="dropdown" aria-label="Serves"><option>Reading list (hosted)</option><option>All apps, by slug</option></select><div class="clickable-icon extra-setting-button" aria-label="Copy address" title="Copy address"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Check DNS" title="Check DNS"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Remove" title="Remove"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Add a domain</div></div><div class="setting-item-control"><input type="text" value="" placeholder="notes.example.com"><button class="hel-button mod-cta">Add</button></div></div></div>
```

```mockup
title: Domain: each domain says what it serves (narrow)
width: 360
height: 340
<style>.setting-item{flex-wrap:wrap;row-gap:8px}.setting-item>.setting-item-info{flex:1 1 100%}.setting-item>.setting-item-control{flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;min-width:0}.hel-segmented{flex-wrap:wrap;max-width:100%}.setting-item-description{overflow-wrap:anywhere}</style><div class="vertical-tab-content"><h2 class="modal-title">Domain</h2><div class="setting-item setting-item-heading "><div class="setting-item-info"><div class="setting-item-name">Custom domains</div><div class="setting-item-description">Use your own domain, like notes.example.com.</div></div><div class="setting-item-control"></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name"><span class="hel-status-dot is-success" role="img" aria-label="Live" title="Live"></span> books.example.com</div><div class="setting-item-description">Live.</div></div><div class="setting-item-control"><select class="dropdown" aria-label="Serves"><option>Reading list (hosted)</option><option>All apps, by slug</option></select><div class="clickable-icon extra-setting-button" aria-label="Copy address" title="Copy address"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Check DNS" title="Check DNS"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16"/></svg></div><div class="clickable-icon extra-setting-button" aria-label="Remove" title="Remove"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></div></div></div><div class="setting-item "><div class="setting-item-info"><div class="setting-item-name">Add a domain</div></div><div class="setting-item-control"><input type="text" value="" placeholder="notes.example.com"><button class="hel-button mod-cta">Add</button></div></div></div>
```

### What a visitor sees

```mockup
title: Visitor sign-in on a hosted site (normal)
width: 640
height: 290
<style>.pub-center{max-width:420px;margin:48px auto;padding:0 16px}.pub-center h1{font-size:1.4em;margin:0 0 8px}.pub-muted{color:var(--text-muted)}.pub-actions{display:flex;flex-direction:column;gap:8px;margin-top:16px}</style><main class="pub-center"><h1>Reading list</h1><p class="pub-muted">Sign in to see this page.</p><div class="pub-actions"><button class="hel-button mod-cta">Sign in with Google</button><p class="pub-muted">Or open the invite link you were sent. It signs this browser in.</p></div></main>
```

```mockup
title: Visitor sign-in on a hosted site (narrow)
width: 360
height: 290
<style>.pub-center{max-width:420px;margin:48px auto;padding:0 16px}.pub-center h1{font-size:1.4em;margin:0 0 8px}.pub-muted{color:var(--text-muted)}.pub-actions{display:flex;flex-direction:column;gap:8px;margin-top:16px}</style><main class="pub-center"><h1>Reading list</h1><p class="pub-muted">Sign in to see this page.</p><div class="pub-actions"><button class="hel-button mod-cta">Sign in with Google</button><p class="pub-muted">Or open the invite link you were sent. It signs this browser in.</p></div></main>
```

```mockup
title: Visitor: monthly limit reached (normal)
width: 640
height: 200
<style>.pub-center{max-width:420px;margin:48px auto;padding:0 16px}.pub-center h1{font-size:1.4em;margin:0 0 8px}.pub-muted{color:var(--text-muted)}.pub-actions{display:flex;flex-direction:column;gap:8px;margin-top:16px}</style><main class="pub-center"><h1>This site is over its limit</h1><p class="pub-muted">It has had all the visits its plan allows this month. Try again later.</p></main>
```

```mockup
title: Visitor: monthly limit reached (narrow)
width: 360
height: 200
<style>.pub-center{max-width:420px;margin:48px auto;padding:0 16px}.pub-center h1{font-size:1.4em;margin:0 0 8px}.pub-muted{color:var(--text-muted)}.pub-actions{display:flex;flex-direction:column;gap:8px;margin-top:16px}</style><main class="pub-center"><h1>This site is over its limit</h1><p class="pub-muted">It has had all the visits its plan allows this month. Try again later.</p></main>
```

An unpublished or unknown host shows today's plain "Nothing here" page. A site loads as itself, with no Helenite bar.

### Parts

Reused: `Setting`, `Modal`, `ui.segmented`, `ui.statusDot`, `ui.emptyState`, `ui.loadingState`, extra buttons, `Menu`, the server's sign-in page layout. **Lacking: none.** The visitor pages are plain HTML from the Worker. Settings pages and modals are not tab screens, so no new Back/Forward states; hosted sites walk pages with the browser's own.

## 3. Tasks

| Task | Does | Needs first |
|---|---|---|
| HELENITEEX-40 | Bundle format, wire types, bundler, web shim note copy | nothing |
| HELENITEEX-39 | R2 hosting, upload, versions, routing, custom domains | 40 |
| HELENITEEX-42 | Usernames, visibility, edge sign-in, quotas, plan limits, takedown | 39 |
| HELENITEEX-41 | The screens above, preview, publish, rollback | 40, 39, 42 |
| New: launch | Public docs, owner's production steps, end-to-end check | 41 |

**How to check the whole:** on staging (and `wrangler dev`), publish an app-site and a vault app; open both with the laptop's Helenite closed; check SPA deep links, invite-only refusal and sign-in, rollback, unpublish, and a Free account refused a second site.

## Not doing

Backend code or containers, hosted vault-note sites, end-to-end encryption, marketplace, automatic republish when notes change.
