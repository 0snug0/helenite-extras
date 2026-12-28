# Deploy

Puts an app or a site of your project online with the cloud account you already have, for only the people you name. One list shows what is online, who can open it and what needs an update. Open it with **Deploy: Show**, in a tab, or **Deploy: Show in right sidebar**.

It works with **Firebase** and **Cloudflare**. The **Providers** tab says what is missing for each and gives the command to copy.

| | Firebase | Cloudflare |
| --- | --- | --- |
| Its tool | `npm install -g firebase-tools`, then `firebase login` | `npm install -g wrangler`, then `wrangler login` |
| Also | | A token, and Zero Trust set up once ([below](#set-up-cloudflare)) |
| People sign in with | Google | A code sent to their email |
| Your own domain | No | Yes, or a workers.dev address |
| The app's code | Anyone with the address can download it | Only the people you name |

## Put something online

1. Run **Deploy: Put online**, or press the plus.
2. Pick what, where, and who can open it: only you, or people you name by their email. Firebase asks for a project, Cloudflare for a domain, which can stay empty. A site is open to anyone.
3. **Check** lists the files and notes that will be sent, what will be made and what can cost money. It changes nothing.
4. **Put online** does it. The list shows how far it is.

With Firebase, if the list says people cannot sign in yet, open the settings page it links to and add the address it names. Firebase's tool cannot do that step.

## Set up Cloudflare

1. Turn this plugin on for **all projects**, in Settings, Plugins. Helenite keeps account tokens only for plugins that are on everywhere.
2. Install Wrangler and sign in: `npm install -g wrangler`, then `wrangler login`.
3. On **Providers**, press **Add a token** (the key) on Cloudflare's row. The form lists the permissions to give it and opens Cloudflare's token page. The token goes to your keychain. This plugin uses it for the sign-in rules, the notes and your domain.
4. [Set up Zero Trust](https://developers.cloudflare.com/cloudflare-one/setup/) once in the account. Cloudflare asks for payment details, also for the free plan, which covers 50 people. **Check** says so when it is not done.

Your own domain has to be in the same Cloudflare account. An address that already has a DNS record or belongs to another Worker is refused, so nothing that works today is replaced.

### Let agents use Cloudflare

The robot button on Cloudflare's row shows the command that adds [Cloudflare's own MCP server](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) to Claude Code, for the rest of your account: DNS, storage, other Workers. On its consent screen pick **Read only**, as your agent may change things there without asking. The server covers Cloudflare's API as a whole. We have not confirmed that Email Routing works through it.

**Save the skill** writes `.claude/skills/deploy-cloudflare/SKILL.md` in the project, which tells agents to leave the apps this plugin put online alone. It is advice, not a lock. The plugin changes no agent setting itself.

## What people online can do

They open the app at its own address, sign in, and use it with your notes: reading and writing exactly what the app's `vault.read` and `vault.write` name, in Markdown notes only. Nobody online can delete a note, or write an `app.md`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` or `SKILL.md`.

**Update** sends your notes, the app and its settings again. A dot shows when something changed here since the last time.

**Notes come back** when Helenite opens the project, when you press Refresh, and before each update. If a note changed in both places, yours stays as it is and the online one is saved next to it, as `Name (online, 28 Dec 2026).md`. Nothing is overwritten.

The app's saved data (`store`) is copied once, when the app first goes online. From then on the two are separate.

**Remove** shuts people out, brings changed notes back, then deletes the pages, the online notes and the saved data. If a note cannot be brought back, nothing is deleted. Saved data that differs from yours is kept in a file, which it names.

## Good to know

- **On Firebase, anyone with the address can download the app's code** and see its name. Notes, settings, saved data and the list of people need a sign-in.
- Google or Cloudflare stores the notes, and can read them.
- **Cost on Cloudflare.** The free Workers plan stops for the day at 100,000 requests and does not bill. On the paid plan, use above what it includes costs money. The plugin cannot see which plan you have, so Check always warns.
- **Cost on Firebase.** A Firebase project without billing cannot cost money. One with billing on can, past the free amounts. A project has one free database, so in a project that already has one the new one is billed. Check warns about each. The plugin never changes a plan.
- Apps that fetch from the network, use secrets, run jobs, call an agent or have a backend cannot go online.
- A note can be 900 KB at most.
- An update works only with the account it was put online with.
- Remove leaves the Firebase project, its web app registration and Google sign-in, or Cloudflare's sign-in by code and your domain's certificate, as other things may use them.
- On Cloudflare, a first try that fails takes away what it made.

It asks for the `shell` permission, to run `firebase` and `wrangler`. The list of what is online is in the project's config folder, in `deploy.json`: emails and addresses, no passwords.

## Development

| File | What it does |
| --- | --- |
| `src/deploys.ts` | The order of work, the same for every provider |
| `src/providers/types.ts` | What a provider has to do. Add one as a file beside it and a line in `index.ts` |
| `src/providers/firebase*.ts` | Firebase: its steps, its tool, its access rules |
| `src/providers/cloudflare*.ts` | Cloudflare: its steps, Wrangler, its web API, the domain check |
| `src/accounts.ts`, `src/cloudflare-token.ts` | The account type that keeps the Cloudflare token, and the only requests it lets through |
| `src/web/cloudflare-worker.ts`, `cloudflare-jwt.ts` | The Worker: who gets in, and which notes they may read and write |
| `src/pack.ts` | The page files. Follows `packages/publish/src/hosted/bundle.ts` of the Helenite repository |
| `src/sync.ts` | Notes, both ways, without losing text |
| `src/web/` | The page: sign-in, and the `api` an app gets online. Bundled into `main.js` as text |

The order that keeps notes private: the database, its rules, who may open the app, then a check that a stranger is refused, and only then the first note. Firebase's tool has no command that writes a document, so notes go through its own MCP server (`firebase mcp`), with the same sign-in.

On Firebase, an app gets its own Hosting site. All apps of a Firebase project share one database, `helenite-apps`, that this plugin makes. A database of that name it did not make is refused.

On Cloudflare, an app gets a Worker, a D1 database and an Access application of its own. The rule in Access comes first, then an empty Worker that a stranger's request must not get past, then the notes, then the pages. The Worker does not rely on Access alone: it checks the signed `Cf-Access-Jwt-Assertion` header of each request (signature, team, app, times) and looks the email up in the app's own list. Wrangler replaces a domain's DNS record without asking when it has no terminal, so the plugin checks that the domain is free before each deploy.

`pnpm test` runs everything against stand-ins (`test/fake-firebase.mjs`, `test/fake-wrangler.mjs`, `test/cloudflare-stage.ts`), never a real account. `pnpm test:worker` runs the Worker in Cloudflare's own runtime on this computer, with `wrangler dev`, and needs no account. `pnpm test:rules` runs the access rules in Google's Firestore emulator and needs Java 21; CI runs both on every pull request.
