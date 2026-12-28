# helenite-extras

@rules/build-rules.md

## Working in this repository

- `pnpm install`, then `pnpm build`, `pnpm typecheck`, `pnpm test` and `pnpm check:size`.
- Some tests need the app's runtime. They run from the Helenite app's repo and are skipped in a standalone clone.
- `packages/types/helenite.d.ts` is generated from the app's `helenite` module: regenerate it with `pnpm --filter @helenite/types build`, never by hand.
- The `Apps/` folders are builds, and built files (`dist/`, the apps' `view.js` and `view.css`) are never committed: CI builds them into each release (README, Releasing). Edit their sources (`packages/design-system-app`, `packages/plugin-studio`) and regenerate with `scripts/design-system-app.mjs` and `scripts/plugin-studio-docs.mjs`; a test fails while a generated source is stale.
- A change people can see adds its line to `docs/site/start/changelog.mdx`, under the day, starting with its area in bold: `**Plan.**`, `**Agents.**`, `**Build.**` or `**Write.**`.
- A change to these rules goes in `rules/build-rules.md`, the one copy. The checklist itself stays in `docs/dev/app-build-workflow.md`.
