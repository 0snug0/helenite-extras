# Setup steps for the Google OAuth client on Connect Google

What it is: the copy and layout for the steps that will sit on the **Connect Google** page (Settings → Accounts → Add account → Google). I need your approval, and the change needs to go in the Helenite repo.

## Why

> you need to create an oauth client, etc. There needs to be more instructions on setting that up, like what is the Authorized JS origins and Redirect URIs

Today the page shows a single line: "create an OAuth client of type Desktop app, then paste its ID and secret". It doesn't explain how to make the client, which APIs to enable, the consent screen, or why the redirect fields Google mentions in its guides never appear.

## What changes for you

A **How to create a Google OAuth client** card sits above the Client ID and Client secret fields. It is open by default while no client is set. Its body holds the five steps and a short note on JavaScript origins and redirect URIs. The same card appears in the **Change Google OAuth client** dialog, closed there.

```mockup
title: Connect Google, no client set yet
width: 640
height: 620
<div class="hel-disclosure hel-card is-open">
  <div class="hel-card-head" role="button" aria-expanded="true"><div class="hel-disclosure-heading"><div class="hel-card-title">How to create a Google OAuth client</div></div></div>
  <div class="hel-card-body">
    <ol>
      <li><b>Create a project</b> in Google Cloud Console. <a href="#">Open Google Cloud Console</a></li>
      <li><b>Enable the APIs</b>: Gmail API and Google Calendar API, under APIs &amp; Services → Library.</li>
      <li><b>Set up the OAuth consent screen</b>: External, an app name and your email. While it is in Testing, add your own address under Test users.</li>
      <li><b>Create an OAuth client</b>: Credentials → Create credentials → OAuth client ID, type <b>Desktop app</b>.</li>
      <li><b>Paste</b> its Client ID and Client secret below.</li>
    </ol>
    <div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">JavaScript origins and redirect URIs: leave them alone. A Desktop app client has neither field, and Google accepts the address Helenite signs in on (http://127.0.0.1 with a new port each time). A Web application client does not work, because its redirect URI must match a fixed port.</div></div>
  </div>
</div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Client ID</div></div><div class="setting-item-control"><input type="text" placeholder="…apps.googleusercontent.com"></div></div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Client secret</div></div><div class="setting-item-control"><input type="password"></div></div>
<button class="hel-button mod-cta">Connect Google</button>
```

The steps come first, then the fields they lead to, then the button.

```mockup
title: Narrow pane
width: 320
height: 640
<div class="hel-disclosure hel-card is-open">
  <div class="hel-card-head" role="button" aria-expanded="true"><div class="hel-disclosure-heading"><div class="hel-card-title">How to create a Google OAuth client</div></div></div>
  <div class="hel-card-body">
    <ol>
      <li><b>Create a project</b> in Google Cloud Console. <a href="#">Open Google Cloud Console</a></li>
      <li><b>Enable the APIs</b>: Gmail API and Google Calendar API, under APIs &amp; Services → Library.</li>
      <li><b>Set up the OAuth consent screen</b>: External, an app name and your email. While it is in Testing, add your own address under Test users.</li>
      <li><b>Create an OAuth client</b>: Credentials → Create credentials → OAuth client ID, type <b>Desktop app</b>.</li>
      <li><b>Paste</b> its Client ID and Client secret below.</li>
    </ol>
    <div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">JavaScript origins and redirect URIs: leave them alone. A Desktop app client has neither field.</div></div>
  </div>
</div>
<div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Client ID</div></div><div class="setting-item-control"><input type="text"></div></div>
```

At narrow width the text wraps, and nothing is cut off.

## Decisions

| Decision | Picked | Other option | Whose call |
|---|---|---|---|
| Client type | **Desktop app** | Web application | Mine, from the code: `startLoopback` listens on `127.0.0.1:0`, a random port, and only Desktop clients accept any loopback port |
| JS origins / redirect URIs | Say they are not used, and why | Ask for values | Mine, same reason |
| APIs to enable | Gmail and Calendar | Calendar only | Mine: the page asks for both services |
| Container | `ui.disclosure`, open while no client is set | An always-open callout | Mine: once a client is set, the steps are noise |
| Missing-client error | Says the Connect Google page shows how | A link to the docs site | Mine: the docs site has no public URL to link yet |

## Where it lives

- In `helenite-extras` (this PR): the same steps in the docs, `docs/site/ship/accounts.mdx` → "Set up a Google OAuth client", and the error from `packages/connectors/src/main/google-auth.ts` now says the page shows how.
- In the Helenite repo, not done yet: `plugins/core-account-google/src/client.ts`. `clientFields()` adds the disclosure before the two `ui.settings.row`s, replacing the `CLIENT_HELP` callout. `main.ts` doesn't change.

## Not doing

- Checking the client against Google before saving.
- Screenshots of Google Cloud Console: its screens change too often.
