# HELENITEEX-20: Keep Helenite and agent files out of git

Approve one catalog of ignored paths, a managed `.gitignore` block that Helenite keeps current, and two small UI touches. Nothing here is built yet.

## Why

A new vault should never commit `.helenite/`, `/Chats/` or an agent's scratch folder (`.omc/`, `.superpowers/`). Today the lists are scattered: `templates/movie-tv/.gitignore` is partial, `templates/work-home/` has none, `create-helenite/adopt.mjs` has its own, and `catalog/plugins/github/rules/code-rules.json` has a fourth. New agents add new folders and nothing notices.

## Approach (chosen): one catalog, one managed block

```
@helenite/harnesses  ──►  rules/vault-gitignore.json (generated)
  core: Helenite state        │
  per harness: ignorePaths    ├─► app: ensureGitignore(root)  (createVault, vault open, harness launch)
                              ├─► create-helenite adopt.mjs   (reads the same file)
                              └─► templates' .gitignore + code-rules exemptDirs (test fails if stale)
```

- **Catalog.** Groups: `helenite` (`.helenite/`, `.obsidian/`, `.trash/`, `/Chats/`), `local` (`.DS_Store`, `.env`, `.env.*`, `*.log`, `.emit-*`), and `agents`. Each harness in `@helenite/harnesses` declares `ignorePaths` (omc: `.omc/`; claude: `.claude/worktrees/`, `.claude/settings.local.json`; superpowers: `.superpowers/`; gemini: `.gemini/`; codex: `.codex/`; shared: `.scratch/`). Helenite builds the agent group from enabled and detected harnesses, so adding a harness adds its entries with no other change.
- **Managed block.** `ensureGitignore(root)` owns only the text between `# >>> helenite-managed >>>` and `# <<< helenite-managed <<<`, with a one-line "do not edit inside" note. It replaces the block, or appends it when absent. It never touches a line outside it, and leaves out an entry a user already wrote outside. A template's own ignores (`movie-tv`: `99_Internal/Data/movie-recs-draft.json`) stay above the block.
- **When it runs.** (1) `createVault`, after the template is copied, so blank and every template vault get one. (2) Vault open, only when the vault is a git repo or already has a `.gitignore`. (3) A harness launch, for that harness's paths. It is idempotent: no change, no write, no message.
- **Unknown folders.** Helenite does not guess. A top-level dot-folder that is not in the catalog and not ignored gets no automatic entry; it is listed once in the vault-open note as a suggestion.

| Option | For | Against | Verdict |
|---|---|---|---|
| Only a baseline at `createVault` | Simple | Goes stale as agents change | No |
| Append-only merge, no block | No markers | Cannot remove or rename an entry later | No |
| **Managed block + catalog + harness `ignorePaths`** | Extensible, safe for user edits, one source | One generated file to keep fresh | **Chosen** |
| Prompt for everything | User stays in control | Nags on every new agent | Only for unknown folders |

## What changes on screen

Two touches, both small. The New vault dialog and the vault-open note are drawn from the design system (`ui.toggle`, `ui.callout`); the dialog's own code lives in the desktop app, so the build copies its structure when it edits it.

**1. New vault dialog: one toggle row**, on by default, below the template choice.

```mockup
title: New vault (normal width)
width: 520
<div class="hel-card"><div class="hel-card-body" style="display:flex;flex-direction:column;gap:var(--size-4-3)">
  <div class="hel-field"><label>Name</label><input class="hel-input" value="Client work"></div>
  <div class="hel-field"><label>Template</label><select class="hel-select dropdown"><option>Work Home</option></select></div>
  <label class="hel-toggle is-pill is-checked"><input type="checkbox" checked><span class="hel-toggle-check"></span><span class="hel-toggle-label">Keep Helenite and agent files out of git (.gitignore)</span></label>
  <div style="display:flex;justify-content:flex-end;gap:var(--size-4-2)"><button class="hel-button">Cancel</button><button class="hel-button mod-cta">Create</button></div>
</div></div>
```

```mockup
title: New vault (narrow)
width: 300
<div class="hel-card"><div class="hel-card-body" style="display:flex;flex-direction:column;gap:var(--size-4-3)">
  <div class="hel-field"><label>Name</label><input class="hel-input" value="Client work"></div>
  <div class="hel-field"><label>Template</label><select class="hel-select dropdown"><option>Work Home</option></select></div>
  <label class="hel-toggle is-pill is-checked"><input type="checkbox" checked><span class="hel-toggle-check"></span><span class="hel-toggle-label">Ignore Helenite and agent files in git</span></label>
  <div style="display:flex;justify-content:flex-end;gap:var(--size-4-2)"><button class="hel-button">Cancel</button><button class="hel-button mod-cta">Create</button></div>
</div></div>
```

**2. Vault-open note** when the managed block changed, or an unknown folder was found. One line, one icon action (`file-diff` opens `.gitignore`), dismissible. Nothing shows when nothing changed.

```mockup
title: Vault open note (normal width)
width: 520
<div class="hel-callout callout is-info"><div class="hel-callout-text">Added .omc/ and .gemini/ to .gitignore. Found .newagent/ (not ignored).</div><button class="hel-button hel-callout-action" aria-label="Open .gitignore" title="Open .gitignore">&#8599;</button></div>
```

```mockup
title: Vault open note (narrow)
width: 300
<div class="hel-callout callout is-info"><div class="hel-callout-text">Added .omc/ and .gemini/ to .gitignore. Found .newagent/ (not ignored).</div><button class="hel-button hel-callout-action" aria-label="Open .gitignore" title="Open .gitignore">&#8599;</button></div>
```

(The arrow stands in for the Lucide `file-diff` icon in the mockup.)

**Reuses:** `ui.toggle` (pill), `ui.field`, `ui.dropdown`, `ui.button`, `ui.callout`, `ui.tooltip` via `title`/`aria-label`. **Missing:** none.

## Decisions to lock

| Decision | Pick | Whose call |
|---|---|---|
| Merge style | Managed block, user lines untouched | Mine |
| `.gitignore` toggle | In New vault dialog, on by default, one line | Mine |
| Placement | Below the template choice, above the buttons | Mine |
| Icon or text | Text label on the toggle; icon-only `file-diff` button with tooltip on the note | Mine |
| Vault-open note | One line, dismissible, hidden when nothing changed | Mine |
| Unknown folders | Suggest once, never auto-add | Mine |
| `.claude/` | Ignore only `.claude/worktrees/` and `settings.local.json`, so team skills and settings stay committable. The ticket said `.claude/`: say if you want the whole folder | **Yours** |
| Existing vaults | Update only when already a git repo or has a `.gitignore`; never create one unasked | Mine |

## Files (for the build)

Desktop app (not this repo): `createVault`, vault-open hook, harness launch, `ensureGitignore`. Here: `rules/vault-gitignore.json` (generated) plus a script and a stale-check test, `packages/create-helenite/adopt.mjs` (read the catalog instead of `IGNORED`/`SKIP_ANYWHERE` for vault-level paths), `templates/movie-tv/.gitignore` and a new `templates/work-home/.gitignore` (managed block), `catalog/plugins/github/rules/code-rules.json` (`exemptDirs` from the catalog), `packages/types` (harness `ignorePaths`).

## Steps

1. Add `ignorePaths` to `HarnessDef` and fill it per harness; generate `rules/vault-gitignore.json`.
2. Write `ensureGitignore` (pure text in, text out) with tests: absent file, block present, user duplicates, template ignores kept, no-op rewrite.
3. Call it from `createVault`, vault open and harness launch.
4. Add the toggle and the vault-open note.
5. Point `adopt.mjs`, both templates and `code-rules.json` at the catalog.

## How to check

- Unit tests for `ensureGitignore` pass, including idempotence and user lines outside the block untouched.
- Create a blank vault and one from each template: each has the block; `movie-tv` keeps its own line.
- Drop `.omc/` into a vault with git, reopen: the block gains it and the note shows once, not again.
- `view_screenshot` of the dialog and the note, normal and narrow, light and dark; `pnpm test`, `pnpm check:size`, design check.

## Not doing

Scanning file contents, per-user global git ignore, rewriting git history for already committed state.
