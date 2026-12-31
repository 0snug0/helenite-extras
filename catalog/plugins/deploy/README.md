# Deploy

Puts an app, a site or a server of your project online with the cloud account you already have, for only the people you name. One list shows what is online, who can open it and what needs an update. Open it with **Deploy: Show**, in a tab, or **Deploy: Show in right sidebar**.

It works with **Firebase**, **Cloudflare**, and **Supabase with its pages on Netlify or AWS**. A site can also go on **Netlify** or **AWS Amplify** alone, a folder with its own server goes on **Google Cloud Run** ([below](#put-a-server-on-google-cloud-run)), and an app with its own **Cloudflare Worker** goes on Cloudflare ([below](#put-an-app-with-its-own-cloudflare-worker-online)). The **Providers** tab says what is missing for each and gives the command to copy.

| | Firebase | Cloudflare | Supabase, pages on Netlify |
| --- | --- | --- | --- |
| Its tool | `npm install -g firebase-tools`, then `firebase login` | `npm install -g wrangler`, then `wrangler login` | `brew install supabase/tap/supabase` (version 3), then `supabase login`; `npm install -g netlify-cli`, then `netlify login` |
| Also | | A token, and Zero Trust set up once ([below](#set-up-cloudflare)) | Google sign-in, turned on once ([below](#set-up-supabase)) |
| People sign in with | Google | A code sent to their email | Google |
| Your own domain | No | Yes, or a workers.dev address | No |
| The app's code | Anyone with the address can download it | Only the people you name | Anyone with the address can download it |

## Put something online

1. Run **Deploy: Put online**, or press the plus.
2. Pick what, where, and who can open it: only you, or people you name by their email. Firebase and Supabase ask for a project, Cloudflare for a domain, which can stay empty. A site is open to anyone.
3. **Check** lists the files and notes that will be sent, what will be made and what can cost money. It changes nothing.
4. **Put online** does it. The list shows how far it is.

Then add the app's address to the ones Firebase signs people in on: the list names it and links to the settings page. This is needed once for each app, and Firebase's tool cannot do it. The reminder goes at the next Update.

## Today's use, limits and running jobs

Under each app on **Cloudflare**, a line says how much of the free plan's limits is used today: rows written to databases (100,000), rows read (5,000,000) and requests to Workers (100,000). It shows the limit that is closest to full, how much of it is this app's, and when it starts again. The bar turns orange at 80% and red when the limit is used up. The app does nothing for it.

- **The whole account shares the limits**, so two apps in one account show the same bar. Click the line, or **Use today** in the row's menu, for all three limits and what used them.
- **The plan.** Deploy cannot see which plan you have. Pick **Paid** there once, and the limits go.
- **When.** Deploy reads the numbers when you open it, when you press Refresh and every 15 minutes. Cloudflare can be some minutes behind. Without a connection you see the last numbers of today and their time.
- **How.** Deploy asks Cloudflare's statistics with the sign-in Wrangler has (`wrangler auth token`). It holds that sign-in for one request that only reads, and never saves, logs or shows it.

### Show how far a long job is

An app or a script reports a job in a file of its own, and its bar shows under the app's row. It works with every provider, and while Helenite is closed.

```json
// .helenite/deploy/media/first-copy.json: the app's id, then a name you choose for the job
{ "version": 1, "name": "First copy of the tables", "done": 19900, "total": 33089, "unit": "rows",
  "state": "paused", "until": "2027-01-01T00:00:00Z", "at": "2026-12-31T17:14:00Z",
  "text": "Media stops itself at 80,000 row writes a day, to leave room for its sync." }
```

| Key | |
| --- | --- |
| `version`, `name`, `state` | Needed. `state` is `running`, `paused`, `failed` or `done` |
| `done`, `total`, `unit` | How far it is. Without a `total` there is no bar |
| `until` | When a paused job goes on |
| `at` | When you wrote it. Left out: when the file was changed |
| `text` | One sentence, shown as plain text. Cut after 200 characters |

Write the file whole, to another name first and then rename it, so that Deploy never reads half of one. A running job with no news for an hour says that it may have stopped. A finished one stays for a day. Deploy shows 20 for each app. **Remove** deletes the app's folder.

### Read it from another plugin

```js
const deploy = app.plugins.plugins.deploy;
const [media] = await deploy.calls.online({ app: 'media' }); // no `app`: everything that is online
for (const line of media.lines) ui.meter(el, line);          // the same lines as in Deploy
```

Each has `id`, `name`, `url`, `status`, `usage` (null when it is not known), `jobs` and `lines`. No emails, accounts or sign-ins are in it.

## Move an app's database

An app with a database of its own (`database: true`) keeps it in a file on your Mac. The **Databases** tab moves it to your own **Cloudflare** or **Supabase** account, so a second Mac or a few people can use it, and back. The app itself does not change.

1. On **Databases**, press Move on the app's row. Or ask an agent to: it fills in the form, and you press the buttons.
2. Pick where to, and the account (Cloudflare) or project (Supabase).
3. **Check** says what it costs and the free limits, what is made, how many rows are sent and what changes. It makes nothing.
4. **Move** makes the database, runs the app's migrations, checks that a stranger is refused, copies the rows, compares every value and only then switches the app. Until that last step the app has the database it had, also after an error, **Stop** or a crash. The old database is kept as a backup until you remove it.

| | Cloudflare | Supabase |
| --- | --- | --- |
| What is made | A D1 database and a Worker, `helenite-<app id>` | A schema in the project's Postgres and an Edge Function, `helenite-<app id>` |
| Needs | Wrangler, signed in. No token, no Zero Trust | The Supabase tool (version 3), signed in |
| Free | 500 MB a database, 100,000 rows written a day | 500 MB and two active projects; a project pauses after a week with little use |

- **The network.** A hosted database needs it to save. Without it you see the last copy.
- **Who can use it** gives each person or device a code of its own, shown once, and shuts one out at once. Everyone let in can read and change all of the app's data. The key is in your keychain, and never in the project. The host keeps only its fingerprint.
- **Tables.** The Mac that moved the database updates them. Open the app there first after an update with new migrations.
- **Not here.** An app with its own Worker keeps its own sync. Firebase is not offered: its Postgres costs money after a trial, and Firestore cannot run these queries.

How the parts talk to each other is in [app-database-hosts.md](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/app-database-hosts.md).

## Put a server on Google Cloud Run

A folder in `Apps/` with a `Dockerfile` is a server. Cloud Run builds it from that file and runs it. It gets no notes. Your server has to listen on the port in `PORT` (8080).

**Cloud Run needs a billing account, and building, storing and running can cost money** ([pricing](https://cloud.google.com/run/pricing)).

1. Install the Google Cloud CLI: `brew install --cask gcloud-cli`, then `gcloud auth login`.
2. In **Put online**, pick the folder, then the account and the Google Cloud project. Both are named on every command, and Google credential variables such as `GOOGLE_APPLICATION_CREDENTIALS` are kept from the tool. The region is the one `gcloud` is set to (`run/region`), else `us-central1`.
3. Pick who can open it: only you (the default), people you name, or anyone.

The folder is copied without dot files (`.env`, `.gitignore`, `.dockerignore`), links and `node_modules`, and a file that looks like a secret stops it. Everything else is uploaded.

**Named people sign in through [IAP](https://docs.cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run), which needs an OAuth client you make once for the project.** Until then nobody is let in, and the list says so.

1. In the console, under [Google Auth Platform](https://console.cloud.google.com/auth/branding), set up the app with the audience **External**.
2. Under [Clients](https://console.cloud.google.com/auth/clients), make a client of the type **Web application**. Then add the redirect address `https://iap.googleapis.com/v1/oauth/clientIds/CLIENT_ID:handleRedirect`, with the client's own ID in it.
3. In [IAP](https://console.cloud.google.com/security/iap), give the project that client (**Custom OAuth**).
4. Press Refresh in the list.

Anyone with a role on the whole Google Cloud project that opens IAP or invokes Cloud Run can get in too. The plugin does not change project roles.

**Accounts Helenite keeps to chosen projects** are refused, as for AWS below.

**Remove** deletes the service, its images and its source files. The project, the shared `cloud-run-source-deploy` repository and bucket, the APIs it turned on and your OAuth client stay.

## Sign-in: one place for who can open your apps

The **Sign-in** tab holds one list of people and one Google client, for all your projects.

- **People** can open every app that says **Everyone in Sign-in**. Adding or removing someone counts at once in the apps of the open project. In another project, a line above its list says that Sign-in changed: press **Apply** there. The last person cannot be removed.
- **One app can differ.** The people button on its row, here or on **Online**, picks everyone in Sign-in, people you name for it, or, for an app with its own Worker, no one, which closes its web page. An app that was online before you made the list keeps its people until you change them. New ones start with the list. The account an app with notes was put online with can always open it.
- **How people sign in** depends on the app, and is shown on its row: Google for an app with its own Worker and on Firebase and Supabase, a code by email for other apps on Cloudflare.
- **The Google client** is only for apps with their own Worker. Make one of the type **Web application** in [Google's console](https://console.cloud.google.com/auth/clients), add each app's address to it (the copy button on its row), then type its ID and secret in Deploy. The secret goes to your Mac's keychain, never into a file of the project. Programs you run on this Mac could read it, as they can Wrangler's own sign-in. When it is not there, as on a second Mac, Deploy asks for it.

If an app could not be changed, a red line says that it still lets in the people from before, until **Try again** works.

### What an app with its own Worker does to take part

It says so in its `package.json`, with two paths on its own address:

```json
{ "helenite": { "signIn": { "callback": "/web/auth/callback", "private": "/web/changes" } } }
```

`callback` is where Google sends people back to. `private` answers 401 or 403 to a `GET` without a sign-in. Deploy opens it as a stranger after each update and each change of the people or the client. A red line says when it was not refused, and a new Worker that lets a stranger in is deleted again.

Deploy sets three secrets on the Worker, in one request:

| Secret | Holds |
| --- | --- |
| `SIGN_IN_GOOGLE_ID` | The client ID |
| `SIGN_IN_GOOGLE_SECRET` | The client secret |
| `SIGN_IN_PEOPLE` | Emails in lower case, separated by commas. Absent when no one may sign in |

The app must:

- be closed when any of the three is missing;
- let in only an email that Google says is verified (`email_verified`) and that is on the list;
- look at the list on **every** request, so that a removed person's session ends at once;
- keep other doors, such as a sync with a key of its own, apart from this.

When the Worker is online already, **Update** sets the secrets before it uploads the new code. A new Worker gets them right after, and is closed until then. Without people or a client in Sign-in, Update asks for them and changes nothing.

## Put an app with its own Cloudflare Worker online

A folder in `Apps/` with a `wrangler.jsonc` brings its own Worker. Deploy builds it, makes the database (D1) and file storage (R2) it names, and puts it online. If they are in your account already, Deploy takes them over. The app may use the network, secrets and jobs, as Deploy runs its code as it is and sends no notes.

**Who can open it** comes from [Sign-in](#sign-in-one-place-for-who-can-open-your-apps) when the app says that it takes part. Otherwise the app's own code decides: Deploy then adds no sign-in and does not check it.

1. Install Wrangler and sign in: `npm install -g wrangler`, then `wrangler login`. No token and no Zero Trust are needed, except a token for [your own domain](#your-own-domain-for-such-an-app).
2. In **Put online**, pick the app and the Cloudflare account. With several accounts you pick one yourself: in the wrong one, Deploy would find nothing and make an empty database.
3. **Check** lists what it found in the account, what it makes, the command it runs on this computer and what it sends. It runs and changes nothing.
4. Press **Put online**, or **Complete** when the Worker is online already. Its code and settings are replaced, also plain variables set in Cloudflare's dashboard. Its address, data and secrets stay.

**Update** runs `build.command` in the app's folder, makes what is missing, runs the database changes in `migrations_dir` that are not online yet, and uploads the Worker.

**What `wrangler.jsonc` may hold:** `$schema`, `name`, `main`, `compatibility_date`, `compatibility_flags`, `workers_dev`, `preview_urls`, `d1_databases`, `r2_buckets`, `assets`, `build`, `vars` and `observability`. Any other setting is refused by name, `routes` too, since it can take over an address in use without asking: add your own domain in Deploy instead. Paths have to stay in the app's folder. Leave out `database_id`: databases and file storage are found by name.

**A name is not changed once it is online.** Update refuses a new name for the Worker, the database or the file storage, and a database that is gone, so you never get an empty one in place of yours.

**Secrets** (the key on the row) shows which secrets are set, and changes or clears one. Values are kept by Cloudflare and cannot be shown again. The app names and describes its secrets in its `package.json`:

```json
{ "cloudflare": { "bindings": { "API_KEY": { "description": "What it is for" } } } }
```

**Remove** deletes the Worker and its secrets, and everything that uses its address stops. The database and the file storage always stay. If **Complete** never finished, Remove only takes the row off the list. An address of your own is taken off first.

### Your own domain for such an app

Once the app is online, **Add your own domain** in its menu gives it an address such as `tools.example.com`, beside its `workers.dev` one, which keeps working. An app can have one. It is free in Deploy.

1. The domain has to be in the same Cloudflare account, and this needs [a token](#set-up-cloudflare): Workers product Editor, Zone Read, DNS Read and Workers Routes Edit. The first two groups of the token form are enough. When one is missing, Deploy names it.
2. Type the address and press **Check**. It only reads. It names what uses the address: a DNS record, a wildcard record, a route or another Worker. Mail and text records are not in the way and are kept.
3. **Add** makes a Cloudflare custom domain: Cloudflare makes the DNS record and the certificate.
4. If the address is in use, **Replace…** lists what is replaced or deleted and asks once more. It covers only what you saw: when something else is there by then, Deploy stops. It never touches a wildcard route, which serves other addresses too, or an NS record.

The page then says whether the address waits for its certificate, works or failed, and why. Deploy finds out by opening the address, and looks again every 15 seconds while the page is open. When adding stops halfway, **Try again** goes on with what you agreed to.

**Remove** on that page takes the address off and nothing else. The certificate stays in Cloudflare. What was replaced does not come back.

For an app that takes part in Sign-in, the page shows the address to add to the Google client: until then no one can sign in at the new address. Any other app's own code decides who can open it there too. A sign-in you set up in Cloudflare Access for the `workers.dev` address does not cover it.

## Set up AWS

Pages go to [AWS Amplify Hosting](https://docs.aws.amazon.com/amplify/hosting/userguide/welcome.html) as a zip, with no repository and no build. (AWS also has a newer product called AWS Amplify, which this plugin does not use.)

1. Install the AWS tool: `brew install awscli`. Set up a profile with `aws configure sso`, and give it a region.
2. In **Put online**, pick **AWS Amplify** for a site, or **Supabase, pages on AWS** for an app (set up Supabase too, below).
3. Pick the profile. It is named on every command, and **Check** shows its account and region. The computer's default is never used on its own, and AWS variables such as `AWS_ACCESS_KEY_ID` or `AWS_PROFILE` are kept from the tool.

**Accounts Helenite keeps to chosen projects** reach only terminals. When this project has such an AWS account under Accounts, Deploy refuses to use AWS rather than take another sign-in. Until Helenite says which accounts are limited, it refuses whenever the project has any AWS account there.

## Set up Cloudflare

1. Turn this plugin on for **all projects**, in Settings, Plugins. Helenite keeps account tokens only for plugins that are on everywhere.
2. Install Wrangler and sign in: `npm install -g wrangler`, then `wrangler login`.
3. On **Providers**, press **Add a token** (the key) on Cloudflare's row. The form lists the permissions to give it, grouped by what needs them, and opens Cloudflare's token page. The token goes to your keychain. This plugin uses it for the sign-in rules, the notes and your domain.
4. [Set up Zero Trust](https://developers.cloudflare.com/cloudflare-one/setup/) once in the account. Cloudflare asks for payment details, also for the free plan, which covers 50 people. **Check** says so when it is not done.

For an app that shows your notes, your own domain has to be in the same Cloudflare account. An address that already has a DNS record or belongs to another Worker is refused, so nothing that works today is replaced.

### Let agents use Cloudflare

The robot button on Cloudflare's row shows the command that adds [Cloudflare's own MCP server](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) to Claude Code, for the rest of your account: DNS, storage, other Workers. On its consent screen pick **Read only**, as your agent may change things there without asking. The server covers Cloudflare's API as a whole. We have not confirmed that Email Routing works through it.

**Save the skill** writes `.claude/skills/deploy-cloudflare/SKILL.md` in the project, which tells agents to leave the apps this plugin put online alone. It is advice, not a lock. The plugin changes no agent setting itself.

## Set up Supabase

People sign in with Google, through a Google client of your own. You do this once for a Supabase project; the plugin never sees the client's secret. After **Put online**, the list says what is left and opens the page for it.

1. In [Google's console](https://console.cloud.google.com/auth/clients), make an OAuth client of the type **Web application**. Add the redirect address the list names, `https://<project>.supabase.co/auth/v1/callback`.
2. In Supabase, under Authentication, Sign In / Providers, turn on **Google** and paste the client's ID and secret.
3. Under Authentication, URL Configuration, add the app's address to **Redirect URLs**. Each new app needs this step.
4. Press Refresh in the list. The line goes away when sign-in works.

If you have more than one Supabase organization, make the project in Supabase and pick it here, as each organization has its own plan. A project the plugin makes gets a random database password that is kept nowhere. Set a new one in Supabase if you ever need it.

## What people online can do

They open the app at its own address, sign in, and use it with your notes: reading and writing exactly what the app's `vault.read` and `vault.write` name, in Markdown notes only. Nobody online can delete a note, or write an `app.md`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` or `SKILL.md`.

**Update** sends your notes, the app and its settings again. A dot shows when something changed here since the last time.

**Notes come back** when Helenite opens the project, when you press Refresh, and before each update. If a note changed in both places, yours stays as it is and the online one is saved next to it, as `Name (online, 28 Dec 2026).md`. Nothing is overwritten.

The app's saved data (`store`) is copied once, when the app first goes online. From then on the two are separate.

**Remove** shuts people out, brings changed notes back, then deletes the pages, the online notes and the saved data. If a note cannot be brought back, nothing is deleted. Saved data that differs from yours is kept in a file, which it names.

## Good to know

- **On Firebase, Netlify and AWS, anyone with the address can download the app's code** and see its name. Notes, settings, saved data and the list of people need a sign-in.
- Google, Cloudflare or Supabase stores the notes, and can read them.
- **Cost on Cloudflare.** The free Workers plan stops for the day at 100,000 requests and does not bill. On the paid plan, use above what it includes costs money. The plugin cannot see which plan you have, so Check always warns.
- **Cost on Firebase.** A Firebase project without billing cannot cost money. One with billing on can, past the free amounts. A project has one free database, so in a project that already has one the new one is billed. Check warns about each. The plugin never changes a plan.
- **Cost on AWS.** Amplify Hosting bills for what visitors download and what is stored, past what your account's free offer covers ([pricing](https://aws.amazon.com/amplify/amplifyhosting/)). Check always warns.
- **Cost on Netlify.** On the free plan each update of the pages takes 15 of 300 credits, so about 20 a month for all your sites together. When they run out, Netlify pauses all your sites until the next month. The plugin skips the pages when they did not change, so sending notes alone costs nothing. On a paid plan, more credits cost money.
- **Supabase pauses a free project** after a week without use. Resume it in Supabase. Nothing is lost for a year. On a paid plan, each project adds to the bill.
- On Supabase, a person's account has to be opened by Google alone. Someone who also linked another service to it is refused.
- Apps that fetch from the network, use secrets, run jobs, call an agent or have a backend cannot go online, unless they bring their own Cloudflare Worker.
- A note can be 900 KB at most.
- An update works only with the account it was put online with.
- Remove leaves the Firebase project, its web app registration and Google sign-in, Cloudflare's sign-in by code and your domain's certificate, or the Supabase project, its Google sign-in and the accounts of people who signed in, as other things may use them.
- On Cloudflare, a first try that fails takes away what it made.

It asks for the `shell` permission, to run `firebase`, `wrangler`, `supabase`, `netlify`, `aws` and `gcloud`. The list of what is online is in the project's config folder, in `deploy.json`: emails and addresses, no passwords. The list of people in Sign-in and the Google client's ID are in the plugin's own settings, and the client's secret is in the keychain (`security`).

## Development

| File | What it does |
| --- | --- |
| `src/deploys.ts` | The order of work, the same for every provider |
| `src/sign-in.ts`, `src/keychain.ts`, `src/providers/worker-door.ts` | Sign-in: the people and the Google client, which app has what of it, the client's secret, and the check as a stranger |
| `src/providers/types.ts` | What a provider has to do. Add one as a file beside it and a line in `index.ts` |
| `src/providers/firebase*.ts` | Firebase: its steps, its tool, its access rules |
| `src/providers/cloudflare*.ts` | Cloudflare: its steps, Wrangler, its web API, the domain check |
| `src/providers/cloudflare-worker-app.ts`, `worker-config.ts`, `cloudflare-made.ts` | An app with its own Worker: its steps, its `wrangler.jsonc`, and what of it was made or found |
| `src/domains.ts`, `src/providers/worker-domain.ts` | An app's own domain: the order of work, and what is asked of Cloudflare |
| `src/providers/parts.ts`, `pair.ts` | A provider made of two: one keeps the notes, one serves the pages. A page host alone puts a site online |
| `src/providers/supabase*.ts` | Supabase: its steps, its tool, the tables and who may use them |
| `src/providers/netlify*.ts` | Netlify: a page host, and its tool |
| `src/providers/aws*.ts`, `src/zip.ts` | AWS Amplify Hosting: a page host, its tool and the zip it takes |
| `src/providers/cloudrun*.ts` | Google Cloud Run: a server, its tool and who IAP lets in |
| `src/limited.ts` | Refuses an AWS or Google account Helenite keeps to chosen projects |
| `src/accounts.ts`, `src/cloudflare-token.ts` | The account type that keeps the Cloudflare token, and the only requests it lets through |
| `src/web/cloudflare-worker.ts`, `cloudflare-jwt.ts` | The Worker: who gets in, and which notes they may read and write |
| `src/web/db-*.ts` | An app's database at a host: the Worker and the Edge Function, and the two databases. The gateway itself is `packages/db-gateway` |
| `src/pack.ts` | The page files. Follows `packages/publish/src/hosted/bundle.ts` of the Helenite repository |
| `src/sync.ts` | Notes, both ways, without losing text |
| `src/web/` | The page: sign-in, and the `api` an app gets online. Bundled into `main.js` as text |

The order that keeps notes private: the database, its rules, who may open the app, then a check that a stranger is refused, and only then the first note. Firebase's tool has no command that writes a document, so notes go through its own MCP server (`firebase mcp`), with the same sign-in.

On Firebase, an app gets its own Hosting site. All apps of a Firebase project share one database, `helenite-apps`, that this plugin makes. A database of that name it did not make is refused.

On Cloudflare, an app gets a Worker, a D1 database and an Access application of its own. The rule in Access comes first, then an empty Worker that a stranger's request must not get past, then the notes, then the pages. The Worker does not rely on Access alone: it checks the signed `Cf-Access-Jwt-Assertion` header of each request (signature, team, app, times) and looks the email up in the app's own list. Wrangler replaces a domain's DNS record without asking when it has no terminal, so the plugin checks that the domain is free before each deploy.

For an app with its own Worker, `Provider.for(kind)` gives a provider of its own, so a missing token never stands in its way. Wrangler gets a settings file in a temporary folder, with full paths, the account and the database's id, and without `build`. The account is also in `CLOUDFLARE_ACCOUNT_ID`, as `wrangler r2 bucket list` does not read the file. Its own domain goes through Cloudflare's web API and not Wrangler, which replaces what is there when it has no terminal and cannot read DNS records. The API's override flags are sent only for what the user agreed to, so something that came in between ends in a 409. Cloudflare documents only the flag for another Worker's domain; if it refuses to replace a DNS record, Deploy says which one to delete. A secret's value goes in on Wrangler's input, and a failure is told without Wrangler's words, which could repeat it.

On Supabase, all apps of a project share three tables in `public` and one in a schema of the plugin's own, which the web API does not show. Every table has row security, everything Supabase grants by default is taken away, and signed-in people get only the right to read, for the apps that list them. Writes go through three functions that check the person and the path. A person counts by the Google identity Supabase Auth keeps for them, not by the email in their token. Before the first note, the plugin asks for each table with the page's own key and no sign-in, and goes on only when Postgres itself refuses. Tables of the same names it did not make are refused. The last app takes them away.

`pnpm test` runs everything against stand-ins (`test/fake-*.mjs`, `test/*stage.ts`), never a real account. For Supabase the SQL runs in a real Postgres inside the test. `pnpm test:supabase` runs the rules in Supabase's own local stack, on podman when it is there, else Docker. `pnpm test:worker` runs the Worker in Cloudflare's own runtime on this computer, with `wrangler dev`, and needs no account. `pnpm test:rules` runs the access rules in Google's Firestore emulator and needs Java 21; CI runs all three on every pull request.
