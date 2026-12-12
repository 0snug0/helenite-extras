# github

@rules/build-rules.md

## This plugin

- One `github` view (screen in view state, Back and Forward via `leaf.setViewState`) plus a `github-widget` view and code block. Never add a second full view type.
- All `gh` and `git` calls go through `store.ts`, which caches and de-duplicates. Views and widgets read the store; they never run `gh` themselves.
- Settings: global defaults in `data.json`, per-vault overrides (`repoPath`, `prState`, `prLimit`, `commitLimit`) in `<configDir>/github.json`, the vault wins. `settings.ts` is pure and tested; `main.ts` `setValue` / `writeOverride` write to the right place. No token is stored: auth is `gh auth login`.
- Check with `pnpm --filter ./catalog/plugins/github test`, `pnpm check:size` and `node scripts/design-check.mjs catalog/plugins/github` from the repo root.
