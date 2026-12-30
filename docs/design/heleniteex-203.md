# Deploy asks for Cloudflare's new Workers role

The token form stops asking for the permission Cloudflare calls legacy. Please approve the new list.

## Why

The form lists **Account: Workers Scripts, Edit**. Cloudflare now marks it legacy and replaces it with the **Editor** role at the **Workers product** scope ([Workers roles and permissions](https://developers.cloudflare.com/workers/authorization/workers)). The old one has no end date and still works.

## What changes for you

Two lines in the **Add a token** form. The role replaces the legacy permission in the same place, and your own domain gains one zone permission. Nothing else moves.

```mockup
title: Add a token, normal width
width: 560
<p>Make an API token in Cloudflare with these permissions, for the one account you use:</p>
<ul><li>Account: Access: Apps and Policies, Edit</li><li>Account: Access: Organizations, Identity Providers, and Groups, Edit</li><li>Account: D1, Edit</li><li>Account: Workers product, Editor role</li></ul>
<p>For your own domain, also:</p>
<ul><li>Zone: Zone, Read</li><li>Zone: DNS, Read</li><li>Zone: Workers Routes, Edit</li></ul>
<p><button class="hel-button">Open Cloudflare’s token page ↗</button></p>
<div class="hel-field is-fill"><label class="hel-field-label">Token</label><div class="hel-field-control"><input type="password" class="hel-input"></div><div class="hel-field-hint">Kept in your keychain. No project or agent can read it.</div></div>
<button class="hel-button mod-cta">Connect</button>
```

```mockup
title: Add a token, narrow
width: 320
<p>Make an API token in Cloudflare with these permissions, for the one account you use:</p>
<ul><li>Account: Access: Apps and Policies, Edit</li><li>Account: Access: Organizations, Identity Providers, and Groups, Edit</li><li>Account: D1, Edit</li><li>Account: Workers product, Editor role</li></ul>
<p>For your own domain, also:</p>
<ul><li>Zone: Zone, Read</li><li>Zone: DNS, Read</li><li>Zone: Workers Routes, Edit</li></ul>
<p><button class="hel-button">Open Cloudflare’s token page ↗</button></p>
<div class="hel-field is-fill"><label class="hel-field-label">Token</label><div class="hel-field-control"><input type="password" class="hel-input"></div><div class="hel-field-hint">Kept in your keychain. No project or agent can read it.</div></div>
<button class="hel-button mod-cta">Connect</button>
```

Look at the last line of each list. The form sits inside Helenite's own dialog, which is not drawn. The button's arrow is the existing Lucide `arrow-up-right` icon.

Parts reused: `ui.button`, `ui.field`, `ui.textInput`, and `ui.dropdown` (only when a token reaches several accounts). None is missing.

## Decisions

### Ask for Editor, not Admin

The token reads the workers.dev name, lists and detaches custom domains, and reads Worker settings. Wrangler's own sign-in creates the Workers, so the token never needs Admin. Cloudflare does not say which role each of those calls needs; Editor covers reading and changing Workers.

### Replace the old line, do not list both

One name to follow. Tokens you made with the old permission keep working, and the code does not change what it calls.

### Add Workers Routes for your own domain

Cloudflare says removing a custom domain needs Editor **and** Zone > Workers Routes > Write. So it goes under **For your own domain, also**, written "Edit" like the other lines. It is not asked of people on a workers.dev address.

### D1 and Access stay as they are

Product roles for Workers give no access to D1, and Cloudflare still lists **D1, Edit** with no replacement for API tokens.

### Plain text, one line each

No icons, tooltips or extra explanation. The lists are never empty. Long lines wrap.

## Not doing

- The "still says needs a token" bug: its own Helenite ticket.
- Changing tokens people already have, or checking which permissions a token holds.

## Still open

Cloudflare's docs do not show the exact words on the token page for picking the role, and nobody has tried a role-only token against these calls. After the build, one real run settles it: make a token from the new list, run **Check** with your own domain, then **Remove**.

## For the build

| File | Change |
| --- | --- |
| `catalog/plugins/deploy/src/cloudflare-token.ts` | In `PERMISSIONS`, `'Account: Workers Scripts, Edit'` becomes `'Account: Workers product, Editor role'`. Add `'Zone: Workers Routes, Edit'` to `DOMAIN_PERMISSIONS`. |
| `catalog/plugins/deploy/manifest.json` | Version 0.2.0 to 0.2.1, so installed copies are offered the update. |
| `docs/site/start/changelog.mdx` | A **Build.** line under the day. |

`accounts.ts` draws the lists from these constants, so it needs no change. The README does not name the permissions.

Check: `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`; then open the form in a test copy of Helenite (or compare with the drawings above) at normal and narrow width, light and dark.
