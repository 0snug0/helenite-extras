# Deploy: the other providers

Cloudflare, Supabase with Netlify, AWS Amplify and Google Cloud Run for the Deploy plugin. It extends the approved design [HELENITEEX-170](HELENITEEX-170.md). **Please approve it.**

## 1. Engineering review

The order of work, packing and note sync stay shared. A provider is still a file in `src/providers/`, but four things in the shared code assume Firebase and move into the provider first (in the Cloudflare task):

- the page script (`deploys.ts` `SCRIPTS`) and the sign-in settings in `web/db.ts` `PageConfig`
- the form's wording (“Their Google emails”) and any extra field (a domain, an account, a configuration)
- what else must be ready (a token), shown on Providers
- page host apart from data, in `types.ts`, so Netlify and AWS can also put a site online alone (Supabase task)

### What the current docs say (checked 2026-12-27)

The tasks read them again before writing a command.

| Finding | What we do |
| --- | --- |
| Wrangler cannot set up Access | Web API with a token in the keychain, also for the D1 notes, so no SQL goes through a shell |
| Zero Trust needs a one-time setup with payment details, even when free (50 people) | Say so in Check; link to it |
| `ctx.access` does not work with static files | `run_worker_first`; the Worker checks the signed header itself |
| Supabase’s built-in email only reaches its own team | Google sign-in, which you turn on once in Supabase with your own Google client |
| Netlify’s free plan: about 20 production deploys a month | Warn in Check |
| Cloud Run: a named person can only open it in a browser through IAP, which needs an OAuth client made in the console | A one-time step, shown on the row. Until then nobody gets in |

### Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Cloudflare sign-in | A code by email (one-time PIN) | Google: one more client to set up |
| Cloudflare domain | Optional; without it, a workers.dev address behind Access | Requiring a domain |
| Supabase sign-in | Google, turned on once by you | Email links (team only); the plugin holding your Google secret |
| AWS | Amplify Hosting’s manual deploy (`create-deployment`) | AWS’s newer Amplify commands. If new accounts cannot start on Hosting, the task asks you |
| Server folder | A folder in `Apps/` with a `Dockerfile`; a staged copy is uploaded, without dot files or secret-looking files | Any folder with a `package.json` |
| Which cloud sign-in | You pick it in the form, and it is named on every command | The computer’s default |
| Limited AWS or Google account | Refuse with a message (below) | Using another sign-in |
| Removing images | Only this service’s images and source files | The shared repository and bucket |

### Limited accounts, and the part in Helenite

A plugin can list this project’s accounts but not tell whether one is limited. The AWS task files a small ticket in the **Helenite** project to add that flag (`GrantedAccount.limited`). It is not needed first: without the flag, Deploy refuses whenever the project has an AWS (or Google) account in Helenite.

### Risks

- Each provider is tested only against a fake tool and local stand-ins (Workers: `wrangler dev`; Supabase: the local stack on podman). A first real run can still fail on a detail; it happens only with your yes.
- Cloudflare’s token account type may need the plugin turned on for all projects. The task checks and says so on Providers.
- Cloudflare’s MCP server covers its whole API; Email Routing is not confirmed. The docs say so.

## 2. Design

Online list: unchanged; new providers only change the line under each name. Back and Forward work as today.

**Providers** (all tasks add a row; the key and agent buttons are Cloudflare’s, and sit in a More menu when narrow):

```mockup
title: Providers
width: 640
height: 520
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><div class="hel-toolbar" role="toolbar"><div class="hel-tabs" role="tablist"><button class="hel-tab">Online</button><button class="hel-tab is-active" aria-selected="true">Providers</button></div><span class="gap"></span><button class="hel-button is-icon clickable-icon" aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button><button class="hel-button is-icon clickable-icon" aria-label="Put online" title="Put online"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-success" title="Ready"></span><div class="hel-list-row-title">Firebase</div><div class="hel-list-row-sub">Ready · signed in as sam@riverahome.example</div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:2"><span class="hel-status-dot is-warning" title="Needs a token"></span><div class="hel-list-row-title">Cloudflare</div><div class="hel-list-row-sub">Signed in · needs a token for sign-in rules</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Add a token" title="Add a token"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg></span></button><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="Let agents use Cloudflare" title="Let agents use Cloudflare"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg></span></button></div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-success" title="Ready"></span><div class="hel-list-row-title">Supabase, pages on Netlify</div><div class="hel-list-row-sub">Ready · both signed in</div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot " title="Not installed"></span><div class="hel-list-row-title">Supabase, pages on AWS</div><div class="hel-list-row-sub">AWS tool not installed</div></div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Install it from a terminal</span></div><pre class="hel-code-block">brew install awscli</pre></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-warning" title="Signed out"></span><div class="hel-list-row-title">Google Cloud Run</div><div class="hel-list-row-sub">Signed out</div></div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Sign in from a terminal</span></div><pre class="hel-code-block">gcloud auth login</pre></div></div>
```

```mockup
title: Providers, narrow
width: 360
height: 600
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><div class="hel-toolbar" role="toolbar"><div class="hel-tabs" role="tablist"><button class="hel-tab">Online</button><button class="hel-tab is-active" aria-selected="true">Providers</button></div><span class="gap"></span><button class="hel-button is-icon clickable-icon" aria-label="Refresh" title="Refresh"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span></button><button class="hel-button is-icon clickable-icon" aria-label="Put online" title="Put online"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-success" title="Ready"></span><div class="hel-list-row-title">Firebase</div><div class="hel-list-row-sub">Ready</div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:1"><span class="hel-status-dot is-warning" title="Needs a token"></span><div class="hel-list-row-title">Cloudflare</div><div class="hel-list-row-sub">Needs a token</div><div class="hel-list-row-actions"><button class="hel-button is-icon clickable-icon hel-list-row-action" aria-label="More" title="More"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button></div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-success" title="Ready"></span><div class="hel-list-row-title">Supabase, pages on Netlify</div><div class="hel-list-row-sub">Ready · both signed in</div></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot " title="Not installed"></span><div class="hel-list-row-title">Supabase, pages on AWS</div><div class="hel-list-row-sub">AWS tool not installed</div></div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Install it from a terminal</span></div><pre class="hel-code-block">brew install awscli</pre></div><div class="hel-list-row has-dot has-sub" style="--hel-list-row-action-count:0"><span class="hel-status-dot is-warning" title="Signed out"></span><div class="hel-list-row-title">Google Cloud Run</div><div class="hel-list-row-sub">Signed out</div></div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Sign in from a terminal</span></div><pre class="hel-code-block">gcloud auth login</pre></div></div>
```

**Agents and Cloudflare**, a screen behind the agent button:

```mockup
title: Agents and Cloudflare
width: 640
height: 300
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Agents and Cloudflare</b><div class="muted">Adds Cloudflare’s own MCP server to Claude Code. On its consent screen pick Read only.</div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Run in a terminal</span></div><pre class="hel-code-block">claude mcp add --transport http cloudflare https://mcp.cloudflare.com/mcp</pre></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Tell agents to leave your apps alone</div><div class="setting-item-description">Writes .claude/skills/deploy-cloudflare/SKILL.md in this project</div></div><div class="setting-item-control"><button class="hel-button">Save the skill</button></div></div></div>
```

```mockup
title: Agents and Cloudflare, narrow
width: 360
height: 380
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Agents and Cloudflare</b><div class="muted">Adds Cloudflare’s own MCP server to Claude Code. On its consent screen pick Read only.</div><div class="hel-code-frame"><div class="hel-code-head"><span class="hel-code-title">Run in a terminal</span></div><pre class="hel-code-block">claude mcp add --transport http cloudflare https://mcp.cloudflare.com/mcp</pre></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Tell agents to leave your apps alone</div><div class="setting-item-description">Writes .claude/skills/deploy-cloudflare/SKILL.md in this project</div></div><div class="setting-item-control"><button class="hel-button">Save the skill</button></div></div></div>
```

**Cloudflare**, in Put online:

```mockup
title: Put online on Cloudflare
width: 640
height: 520
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">An app or a site of this project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Chores</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">Signed in as sam@riverahome.example</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Cloudflare</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Your domain</div><div class="setting-item-description">Empty: a workers.dev address</div></div><div class="setting-item-control"><input type="text" class="hel-input" value="chores.riverahome.example" placeholder="app.example.com"></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Who can open it</div><div class="setting-item-description">They get a code by email</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>People I name</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Their emails</div><div class="setting-item-description">Separated by commas</div></div><div class="setting-item-control"><input type="text" class="hel-input" value="ana@example.com" placeholder=""></div></div><div class="hel-toolbar end"><button class="hel-button mod-cta">Check</button></div></div>
```

```mockup
title: Put online on Cloudflare, narrow
width: 360
height: 720
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">An app or a site of this project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Chores</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">Signed in as sam@riverahome.example</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Cloudflare</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Your domain</div><div class="setting-item-description">Empty: a workers.dev address</div></div><div class="setting-item-control"><input type="text" class="hel-input" value="chores.riverahome.example" placeholder="app.example.com"></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Who can open it</div><div class="setting-item-description">They get a code by email</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>People I name</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Their emails</div><div class="setting-item-description">Separated by commas</div></div><div class="setting-item-control"><input type="text" class="hel-input" value="ana@example.com" placeholder=""></div></div><div class="hel-toolbar end"><button class="hel-button mod-cta">Check</button></div></div>
```

**Supabase and Netlify**, in Check:

```mockup
title: Check for Supabase and Netlify
width: 640
height: 460
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Check</b><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Netlify’s free plan counts each update: about 20 a month, shared by all your sites.</div></div><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">A free Supabase project pauses after a week without use.</div></div><b>What is made</b><ul><li>Tables with row security in the project rivera-home</li><li>A site on Netlify</li></ul><b>What you do once, after</b><ul><li>Turn on Google sign-in in Supabase and add the app’s address</li></ul><div class="muted">12 notes, only for these people · 9 files, 180 KB, anyone can download</div><div class="hel-toolbar end"><button class="hel-button mod-cta">Put online</button></div></div>
```

```mockup
title: Check for Supabase and Netlify, narrow
width: 360
height: 560
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Check</b><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Netlify’s free plan counts each update: about 20 a month, shared by all your sites.</div></div><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">A free Supabase project pauses after a week without use.</div></div><b>What is made</b><ul><li>Tables with row security in the project rivera-home</li><li>A site on Netlify</li></ul><b>What you do once, after</b><ul><li>Turn on Google sign-in in Supabase and add the app’s address</li></ul><div class="muted">12 notes, only for these people · 9 files, 180 KB, anyone can download</div><div class="hel-toolbar end"><button class="hel-button mod-cta">Put online</button></div></div>
```

**AWS**, when the account is limited:

```mockup
title: Refused: a limited AWS account
width: 640
height: 330
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">A site of this project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Club site</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">AWS Amplify</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>AWS Amplify</option></select></div></div><div class="hel-callout callout is-danger" data-callout="danger"><div class="hel-callout-text">This project’s AWS account in Helenite is limited to chosen projects. It reaches only terminals, so Deploy cannot use it, and it will not use another sign-in instead.</div></div></div>
```

```mockup
title: Refused: a limited AWS account, narrow
width: 360
height: 420
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">A site of this project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Club site</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">AWS Amplify</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>AWS Amplify</option></select></div></div><div class="hel-callout callout is-danger" data-callout="danger"><div class="hel-callout-text">This project’s AWS account in Helenite is limited to chosen projects. It reaches only terminals, so Deploy cannot use it, and it will not use another sign-in instead.</div></div></div>
```

**Google Cloud Run**, a folder with its own server:

```mockup
title: Put online on Cloud Run
width: 640
height: 560
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">A folder with its own server (Dockerfile)</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Booking server</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">Google Cloud Run</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Google Cloud Run</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Account</div><div class="setting-item-description">Named on every command</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>sam@riverahome.example</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Project</div><div class="setting-item-description">Your Google Cloud project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>rivera-home</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Who can open it</div><div class="setting-item-description">It gets no notes</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Only me</option><option>People I name</option><option>Anyone</option></select></div></div><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Cloud Run needs a billing account. Building, storing and running it can cost money.</div></div><div class="hel-toolbar end"><button class="hel-button mod-cta">Check</button></div></div>
```

```mockup
title: Put online on Cloud Run, narrow
width: 360
height: 780
<style>.p{padding:var(--size-4-3);display:flex;flex-direction:column;gap:var(--size-4-2)}.p .hel-toolbar{flex-wrap:nowrap}.p .gap{flex:1}.p .hel-tabs{flex:none;overflow:visible}.p .hel-list-row-actions{opacity:1;visibility:visible;pointer-events:auto}.p .hel-select{max-width:100%}.p .hel-callout{margin:0}.p pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.end{justify-content:flex-end}.muted{color:var(--text-muted);font-size:var(--font-ui-small)}</style><div class="p"><b>Put online</b><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">What</div><div class="setting-item-description">A folder with its own server (Dockerfile)</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Booking server</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Where</div><div class="setting-item-description">Google Cloud Run</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Google Cloud Run</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Account</div><div class="setting-item-description">Named on every command</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>sam@riverahome.example</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Project</div><div class="setting-item-description">Your Google Cloud project</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>rivera-home</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Who can open it</div><div class="setting-item-description">It gets no notes</div></div><div class="setting-item-control"><select class="hel-select dropdown"><option>Only me</option><option>People I name</option><option>Anyone</option></select></div></div><div class="hel-callout callout is-warning" data-callout="warning"><div class="hel-callout-text">Cloud Run needs a billing account. Building, storing and running it can cost money.</div></div><div class="hel-toolbar end"><button class="hel-button mod-cta">Check</button></div></div>
```

## 3. Tasks

| Order | Task | What | Needs |
| --- | --- | --- | --- |
| 1 | HELENITEEX-177 Cloudflare | Shared groundwork, Worker, D1, Access, domain, token, agents screen | none |
| 2 | HELENITEEX-178 Supabase and Netlify | Page host apart from data, row security, sites on Netlify alone | 177 |
| 3 | HELENITEEX-179 AWS Amplify | Page host, account guard, Helenite ticket | 178 |
| 4 | HELENITEEX-180 Cloud Run | Server folders, account picker, IAP step | 179 |

No task is added or dropped. Each also updates the plugin’s README and the docs changelog.

**How to check:** `pnpm build typecheck test check:size`; tests against a fake of each tool; a stranger is refused before the first note; Remove deletes only what was made; screenshots of each changed screen, wide and narrow, light and dark. Nothing touches a real cloud account without your yes.
