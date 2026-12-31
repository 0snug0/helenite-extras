# Deploy: use, limits and running jobs of what is online

Deploy shows how much of the provider's free limits an app has used today, and how far its long jobs are. Apps can read and report the same. **Please approve it.**

## Why

Sharing Media's tables printed "19,900 of 33,089 rows. It goes on tomorrow: today's free limit is used." You want to find that in Deploy, for every app, without each app building it. An app that wants to show it too should get it from Deploy.

## What changes for you

### On the app's row

```mockup
title: Online: the use of today, and a job Media reported
width: 680
height: 290
<style>
.deploy-view { display: flex; flex-direction: column; padding: 0; margin: 0 calc(-1 * var(--size-4-3)); }
.deploy-toolbar { flex-wrap: nowrap; padding: var(--size-4-3) var(--size-4-3) var(--size-4-2); }
.deploy-toolbar .hel-tabs { flex: none; overflow: visible; }
.deploy-gap { flex: 1; }
.deploy-body { padding: var(--size-2-1) var(--size-4-3) var(--size-4-4); }
.deploy-live { display: flex; flex-direction: column; gap: var(--size-4-2); padding: 0 var(--size-4-2) var(--size-4-3) var(--size-4-6); font-size: var(--font-ui-small); }
.deploy-live .hel-meter { margin: 0; }
.deploy-use { cursor: pointer; }
.deploy-use .hel-meter-text { color: var(--text-muted); font-size: var(--font-ui-smaller); }
.deploy-fact { color: var(--text-muted); font-size: var(--font-ui-small); }
.deploy-form { display: flex; flex-direction: column; gap: var(--size-4-4); }
.deploy-form .hel-meter { margin: 0; }
.deploy-plan { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-3); }
</style>
<div class="deploy-view">
<div class="hel-toolbar deploy-toolbar" role="toolbar"><div class="hel-tabs" role="tablist"><button class="hel-tab is-active" aria-selected="true">Online</button><button class="hel-tab">Databases</button><button class="hel-tab">Providers</button></div><span class="deploy-gap"></span><button class="hel-button is-icon clickable-icon " aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Put online" title="Put online"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div>
<div class="deploy-body">
<div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:4"><span class="hel-status-dot is-success" title="Online"></span><div class="hel-list-row-title">Media</div><span class="hel-list-row-tag">Its own sign-in</span><div class="hel-list-row-sub">Cloudflare · updated 2 hours ago</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Open" title="Open"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Secrets" title="Secrets"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Update" title="Update"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="More" title="More"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button></div></div>
<div class="deploy-live">
<span class="hel-meter is-warning deploy-use" title="Show all limits"><span class="hel-meter-label">Row writes today</span><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:81%"></span></span><span class="hel-meter-text">81,400 of 100,000 free · 79,500 by Media · resets 16:00</span></span>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">First copy of the tables</span><span class="hel-meter-text">19,900 of 33,089 rows</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:60%"></span></span><div class="hel-meter-sub">Paused until 16:00. Media stops itself at 80,000 row writes a day, to leave room for its sync.</div></div>
</div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:4"><span class="hel-status-dot is-success" title="Online"></span><div class="hel-list-row-title">Trips</div><span class="hel-list-row-tag">3 people</span><div class="hel-list-row-sub">Cloudflare · updated yesterday</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Open" title="Open"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Secrets" title="Secrets"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Update" title="Update"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="More" title="More"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button></div></div>
<div class="deploy-live">
<span class="hel-meter is-warning deploy-use" title="Show all limits"><span class="hel-meter-label">Row writes today</span><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:81%"></span></span><span class="hel-meter-text">81,400 of 100,000 free · 1,900 by Trips · resets 16:00</span></span>
</div>
</div></div>
```

- **Use of today** is there for each app on Cloudflare. The app does nothing for it. The row shows the limit that is closest to full; the bar is the whole account's use, as the limit is.
- **A job** is there only when the app reports one. "80,000" is Media's own stop and is said in Media's words, apart from Cloudflare's 100,000.

```mockup
title: Narrow: the limit is used up, and a job that went quiet
width: 380
height: 330
<style>
.deploy-view { display: flex; flex-direction: column; padding: 0; margin: 0 calc(-1 * var(--size-4-3)); }
.deploy-toolbar { flex-wrap: nowrap; padding: var(--size-4-3) var(--size-4-3) var(--size-4-2); }
.deploy-toolbar .hel-tabs { flex: none; overflow: visible; }
.deploy-gap { flex: 1; }
.deploy-body { padding: var(--size-2-1) var(--size-4-3) var(--size-4-4); }
.deploy-live { display: flex; flex-direction: column; gap: var(--size-4-2); padding: 0 var(--size-4-2) var(--size-4-3) var(--size-4-6); font-size: var(--font-ui-small); }
.deploy-live .hel-meter { margin: 0; }
.deploy-use { cursor: pointer; }
.deploy-use .hel-meter-text { color: var(--text-muted); font-size: var(--font-ui-smaller); }
.deploy-fact { color: var(--text-muted); font-size: var(--font-ui-small); }
.deploy-form { display: flex; flex-direction: column; gap: var(--size-4-4); }
.deploy-form .hel-meter { margin: 0; }
.deploy-plan { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-3); }
</style>
<div class="deploy-view">
<div class="hel-toolbar deploy-toolbar" role="toolbar"><div class="hel-tabs" role="tablist"><button class="hel-tab is-active" aria-selected="true">Online</button><button class="hel-tab">Databases</button><button class="hel-tab">Providers</button></div><span class="deploy-gap"></span><button class="hel-button is-icon clickable-icon " aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Put online" title="Put online"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div>
<div class="deploy-body">
<div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:2"><span class="hel-status-dot is-success" title="Online"></span><div class="hel-list-row-title">Media</div><span class="hel-list-row-tag">Its own sign-in</span><div class="hel-list-row-sub">Cloudflare</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Open" title="Open"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="More" title="More"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button></div></div>
<div class="deploy-live">
<span class="hel-meter is-danger deploy-use" title="Show all limits"><span class="hel-meter-label">Row writes</span><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:100%"></span></span><span class="hel-meter-text">used up until 16:00</span></span>
<div class="hel-meter is-warning is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">First copy of the tables</span><span class="hel-meter-text">19,900 of 33,089 rows</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:60%"></span></span><div class="hel-meter-sub">No news since 09:14. It may have stopped.</div></div>
</div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:2"><span class="hel-status-dot is-success" title="Online"></span><div class="hel-list-row-title">Shop</div><span class="hel-list-row-tag">Anyone</span><div class="hel-list-row-sub">Firebase</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Open" title="Open"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="More" title="More"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button></div></div>
<div class="deploy-live">
<div class="hel-meter is-danger is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Nightly prices</span><span class="hel-meter-text">350 of 1,000 products</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:35%"></span></span><div class="hel-meter-sub">Failed. The shop did not answer.</div></div>
</div>
</div></div>
```

The bar turns orange at 80% and red when the limit is used up. A job that says it is running but has sent nothing for an hour says so. A finished job stays for a day.

### All limits

Click the use line, or **Use today** in the row's menu.

```mockup
title: All limits of the account
width: 680
height: 375
<style>
.deploy-view { display: flex; flex-direction: column; padding: 0; margin: 0 calc(-1 * var(--size-4-3)); }
.deploy-toolbar { flex-wrap: nowrap; padding: var(--size-4-3) var(--size-4-3) var(--size-4-2); }
.deploy-toolbar .hel-tabs { flex: none; overflow: visible; }
.deploy-gap { flex: 1; }
.deploy-body { padding: var(--size-2-1) var(--size-4-3) var(--size-4-4); }
.deploy-live { display: flex; flex-direction: column; gap: var(--size-4-2); padding: 0 var(--size-4-2) var(--size-4-3) var(--size-4-6); font-size: var(--font-ui-small); }
.deploy-live .hel-meter { margin: 0; }
.deploy-use { cursor: pointer; }
.deploy-use .hel-meter-text { color: var(--text-muted); font-size: var(--font-ui-smaller); }
.deploy-fact { color: var(--text-muted); font-size: var(--font-ui-small); }
.deploy-form { display: flex; flex-direction: column; gap: var(--size-4-4); }
.deploy-form .hel-meter { margin: 0; }
.deploy-plan { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-3); }
</style>
<div class="deploy-view">
<div class="hel-toolbar deploy-toolbar" role="toolbar"><b class="deploy-title">Cloudflare: use today</b><span class="deploy-gap"></span><button class="hel-button is-icon clickable-icon " aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button></div>
<div class="deploy-body">
<div class="deploy-form">
<div class="deploy-plan"><span>Workers plan of this account</span><div class="hel-segmented" role="group"><button class="hel-segment is-active" aria-pressed="true">Free</button><button class="hel-segment" aria-pressed="false">Paid</button></div></div>
<div class="hel-meter is-warning is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Rows written</span><span class="hel-meter-text">81,400 of 100,000</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:81%"></span></span><div class="hel-meter-sub">media-db 78,100 · media-sync 1,400 · trips 1,900</div></div>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Rows read</span><span class="hel-meter-text">982,000 of 5,000,000</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:20%"></span></span><div class="hel-meter-sub">media-sync 487,000 · media-db 471,000 · trips 24,000</div></div>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Requests to Workers</span><span class="hel-meter-text">4,210 of 100,000</span></div><span class="hel-meter-bar" role="progressbar"><span class="hel-meter-fill" style="width:4%"></span></span><div class="hel-meter-sub">media-sync 3,900 · trips 310</div></div>
<div class="deploy-fact">All apps in this Cloudflare account share these limits. They reset at 16:00 (midnight UTC). Read 4 minutes ago; Cloudflare can be some minutes behind.</div>
</div>
</div></div>
```

```mockup
title: Narrow, on the paid plan
width: 380
height: 390
<style>
.deploy-view { display: flex; flex-direction: column; padding: 0; margin: 0 calc(-1 * var(--size-4-3)); }
.deploy-toolbar { flex-wrap: nowrap; padding: var(--size-4-3) var(--size-4-3) var(--size-4-2); }
.deploy-toolbar .hel-tabs { flex: none; overflow: visible; }
.deploy-gap { flex: 1; }
.deploy-body { padding: var(--size-2-1) var(--size-4-3) var(--size-4-4); }
.deploy-live { display: flex; flex-direction: column; gap: var(--size-4-2); padding: 0 var(--size-4-2) var(--size-4-3) var(--size-4-6); font-size: var(--font-ui-small); }
.deploy-live .hel-meter { margin: 0; }
.deploy-use { cursor: pointer; }
.deploy-use .hel-meter-text { color: var(--text-muted); font-size: var(--font-ui-smaller); }
.deploy-fact { color: var(--text-muted); font-size: var(--font-ui-small); }
.deploy-form { display: flex; flex-direction: column; gap: var(--size-4-4); }
.deploy-form .hel-meter { margin: 0; }
.deploy-plan { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-3); }
</style>
<div class="deploy-view">
<div class="hel-toolbar deploy-toolbar" role="toolbar"><b class="deploy-title">Cloudflare: use today</b><span class="deploy-gap"></span><button class="hel-button is-icon clickable-icon " aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button></div>
<div class="deploy-body">
<div class="deploy-form">
<div class="deploy-plan"><span>Workers plan of this account</span><div class="hel-segmented" role="group"><button class="hel-segment" aria-pressed="false">Free</button><button class="hel-segment is-active" aria-pressed="true">Paid</button></div></div>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Rows written</span><span class="hel-meter-text">81,400</span></div><div class="hel-meter-sub">media-db 78,100 · media-sync 1,400 · trips 1,900</div></div>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Rows read</span><span class="hel-meter-text">982,000</span></div><div class="hel-meter-sub">media-sync 487,000 · media-db 471,000 · trips 24,000</div></div>
<div class="hel-meter is-default is-stacked"><div class="hel-meter-head"><span class="hel-meter-label">Requests to Workers</span><span class="hel-meter-text">4,210</span></div><div class="hel-meter-sub">media-sync 3,900 · trips 310</div></div>
<div class="deploy-fact">The paid plan has no limit for a day. Read 4 minutes ago; Cloudflare can be some minutes behind.</div>
</div>
</div></div>
```

Deploy cannot see which plan you have, so you say it once per account. It starts on **Free**.

### In an app

```js
// app.md:  uses: { plugins: [deploy.online] }
import { onlineStatus } from "@helenite/ui-kit";
onlineStatus(el, api, { app: "media" });   // the same lines as in Deploy, kept up to date

const [media] = await api.plugins.call("deploy", "online", { app: "media" });   // or the plain data
```

A script outside Helenite, such as Media's Python sync, reports by writing one small file per job. It works while Helenite is closed.

```json
// .helenite/deploy/media/first-copy.json
{ "version": 1, "name": "First copy of the tables", "done": 19900, "total": 33089, "unit": "rows",
  "state": "paused", "until": "2027-01-01T00:00:00Z", "at": "2026-12-31T17:14:00Z",
  "text": "Media stops itself at 80,000 row writes a day, to leave room for its sync." }
```

## Decisions

All of these are my call, except that Deploy holds the data and apps read it from there, which is yours.

### 1. Deploy reads the use with Wrangler's sign-in

No new permission and no token are needed. I checked it on your account today with Wrangler's own commands: they read rows written and read, for one database and for the whole account.

Wrangler's commands do not give today's numbers, though. One gives the last 24 hours, the other an estimate, which was 13% too high for `media-db` (150,920 against 133,342). So Deploy asks Cloudflare's statistics itself, with the sign-in that `wrangler auth token` hands out.

**What it costs:** that sign-in can do all that Wrangler can. Deploy holds it in memory for one read-only request, and never saves, logs or shows it.

### 2. Three limits, Cloudflare only

| Limit on the free plan | For a day |
|---|---|
| Rows written to databases (D1) | 100,000 |
| Rows read from databases (D1) | 5,000,000 |
| Requests to Workers | 100,000 |

They reset at midnight UTC, shown in your time. Other providers show jobs but no use for now; each can add it later without changing the screens.

### 3. Jobs are files, one per job

Each job has its own file, so a script and an app never write over each other. The other choice was one list in `deploy.json`, but a script that writes there could damage the list of what is online.

### 4. Apps reach plugins through a new, general call in Helenite

Today an app cannot reach a plugin, and cannot read `.helenite` either. I would add `api.plugins.call`, which works for any plugin that offers something. You allow it per app, as with other permissions. The other choice, a visible file in your project that changes every 15 minutes, would fill its git history.

This half is in the **Helenite** project. Deploy's own screens do not wait for it.

### 5. When it is read

When you open Deploy, when you press Refresh, and every 15 minutes while Helenite is open. The last numbers are kept, with their time, for when you are offline.

## Not doing

- Alerts when a limit is close.
- Use per month, costs, and file storage (R2).
- Pausing or starting a job from Deploy.

## For the build

**Order**

1. **Use.** `Provider.usage?(records)` for both Cloudflare kinds: one request per account to `/client/v4/graphql`, `d1AnalyticsAdaptiveGroups` (`rowsRead`, `rowsWritten` by `databaseId`) and `workersInvocationsAdaptive` (`requests` by `scriptName`), for today's UTC date. Not checked yet: the Workers part, and both with this sign-in directly; try them first. Database names come from `d1 list`. Name the fix when Wrangler is too old for `auth token`, signed out, or in another account. Kept in `<config>/deploy/usage.json`.
2. **Jobs.** Read and watch `<config>/deploy/<app id>/*.json`. `state` is `running`, `paused`, `failed` or `done`; the file's name is the job's id. At most 20 per app, texts cut at 200 characters and drawn as text. A file that cannot be read gives one line that says so. Remove deletes the app's folder.
3. **Screens.** The lines under the row (`ui.meter`), and the screen `{ screen: 'usage', account }`, so Back and Forward work. The plan goes in `deploy.json` as `plans`. A redraw keeps scroll and focus.
4. **Calls.** `online({ app? })` gives per app: `id`, `name`, `url`, `status`, `usage`, `jobs`, and `lines` that `meter` can draw as they are. No emails, accounts or tokens. `report({ id, …job })` writes a job file of the calling app only; the app's id comes from Helenite, not from the arguments. Other plugins can call the same methods on the plugin.
5. **Helenite's half.** File it in the `helenite` project at the start: a plugin declares `helenite.provides.calls` (name, description, schemas for arguments and result), an app lists `uses.plugins`, and `api.plugins.call(plugin, name, args)` goes through the permission prompt and gives the plugin the caller's id. It rejects with `not-installed` when the plugin is off, and is absent in a published app.
6. **After that lands**, a follow-up in this project, blocked by it: `onlineStatus` in `@helenite/ui-kit`, the example in `docs/dev/vault-apps.md` and `docs/site/build/publish.mdx`, and a check in a real app.
7. **Media**, filed at the end: the sync writes the job file (`status.py`, `words()` in `rows.py`), Services, Database reads from Deploy, and the terminal names Deploy.

**Files**, in `catalog/plugins/deploy`: new `src/usage.ts`, `src/jobs.ts`, `src/calls.ts`, `src/providers/cloudflare-usage.ts`, `src/view/usage.ts`, `src/view/live.ts`; changed `src/main.ts`, `src/nav.ts`, `src/state.ts`, `src/deploys.ts`, `src/providers/types.ts`, `cloudflare.ts`, `cloudflare-worker-app.ts`, `cloudflare-tool.ts`, `src/view/view.ts`, `src/view/online.ts`, `styles.css`, `README.md`, `manifest.json`; and the changelog.

**Check**

- Tests with a stand-in for Cloudflare: two apps in one account, the change of day at midnight UTC, the paid plan, signed out, an old Wrangler, no connection. The sign-in is in no file, log or error.
- Tests for jobs: each state, a quiet one, a damaged file, HTML in a text, a job of an app that is not online.
- Media's real use in Deploy against Cloudflare's dashboard, and a job file written while Helenite is closed.
- Pictures against the drawings above: 680 and 380 wide, light and dark, no jobs, long texts.
- `pnpm build`, `typecheck`, `test`, `check:size` and the design check.
