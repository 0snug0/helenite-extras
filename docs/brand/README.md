# Helenite logo

Copies of the logo for this repository's README. The masters, with every variant and the colours, live in the Helenite repository at `docs/brand/assets/`.

# Intro video

`intro/helenite-intro.mp4` and `intro/poster.png` are rendered by hand from `packages/intro-video` (its README says how) and committed, because CI does not render them. `.github/workflows/hub.yml` publishes both at `https://0snug0.github.io/helenite-extras/intro/`, where the site and the README play the video from.

# Demo videos

None are committed. `pnpm --filter @helenite/demos record -- --only <name> --publish` renders one to `docs/brand/demos/<name>-<light|dark>.mp4` ([packages/demos](../../packages/demos/README.md)).
