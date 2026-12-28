# Deploy

Puts an app or a site of your project online with the cloud account you already have, for only the people you name. One list shows what is online, who can open it and what needs an update. Open it with **Deploy: Show**, in a tab, or **Deploy: Show in right sidebar**.

Firebase is the first provider. You need its tool, signed in: `npm install -g firebase-tools`, then `firebase login`. The **Providers** tab says which of the two is missing and gives the command to copy.

## Put something online

1. Run **Deploy: Put online**, or press the plus.
2. Pick what, in which Firebase project, and who can open it: only you, or people you name by their Google email. A site is open to anyone.
3. **Check** lists the files and notes that will be sent, what will be made and what can cost money. It changes nothing.
4. **Put online** does it. The list shows how far it is.

Then add the app's address to the ones Firebase signs people in on: the list names it and links to the settings page. This is needed once for each app, and Firebase's tool cannot do it. The reminder goes at the next Update.

## What people online can do

They open the app at its own address, sign in with Google, and use it with your notes: reading and writing exactly what the app's `vault.read` and `vault.write` name, in Markdown notes only. Nobody online can delete a note, or write an `app.md`, `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` or `SKILL.md`.

**Update** sends your notes, the app and its settings again. A dot shows when something changed here since the last time.

**Notes come back** when Helenite opens the project, when you press Refresh, and before each update. If a note changed in both places, yours stays as it is and the online one is saved next to it, as `Name (online, 28 Dec 2026).md`. Nothing is overwritten.

The app's saved data (`store`) is copied once, when the app first goes online. From then on the two are separate.

**Remove** shuts people out, brings changed notes back, then deletes the pages, the online notes and the saved data. If a note cannot be brought back, nothing is deleted. Saved data that differs from yours is kept in a file, which it names.

## Good to know

- **Anyone with the address can download the app's code** and see its name. Notes, settings, saved data and the list of people need a sign-in.
- Google stores the notes, and can read them.
- **Cost.** A Firebase project without billing cannot cost money. One with billing on can, past the free amounts. A project has one free database, so in a project that already has one the new one is billed. Check warns about each. The plugin never changes a plan.
- Apps that fetch from the network, use secrets, run jobs, call an agent or have a backend cannot go online.
- A note can be 900 KB at most.
- An update works only with the Google account it was put online with.
- Remove leaves the Firebase project, its web app registration and Google sign-in, as other things may use them.

It asks for the `shell` permission, to run `firebase`. The list of what is online is in the project's config folder, in `deploy.json`: emails and addresses, no passwords.

## Development

| File | What it does |
| --- | --- |
| `src/deploys.ts` | The order of work, the same for every provider |
| `src/providers/types.ts` | What a provider has to do. Add one as a file beside it and a line in `index.ts` |
| `src/providers/firebase*.ts` | Firebase: its steps, its tool, its access rules |
| `src/pack.ts` | The page files. Follows `packages/publish/src/hosted/bundle.ts` of the Helenite repository |
| `src/sync.ts` | Notes, both ways, without losing text |
| `src/web/` | The page: sign-in, and the `api` an app gets online. Bundled into `main.js` as text |

The order that keeps notes private: the database, its rules, who may open the app, then a check that a stranger is refused, and only then the first note. Firebase's tool has no command that writes a document, so notes go through its own MCP server (`firebase mcp`), with the same sign-in.

An app gets its own Hosting site. All apps of a Firebase project share one database, `helenite-apps`, that this plugin makes. A database of that name it did not make is refused.

`pnpm test` runs everything against `test/fake-firebase.mjs`, never a real account. `pnpm test:rules` runs the access rules in Google's Firestore emulator and needs Java 21; CI runs it on every pull request.
