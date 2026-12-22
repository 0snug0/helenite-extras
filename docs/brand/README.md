# Helenite logo

Copies of the logo for this repository's README. The masters, with every variant and the colours, live in the Helenite repository at `docs/brand/assets/`.

# Intro video

`intro/helenite-intro.mp4` and `intro/poster.png` are rendered by hand from `packages/intro-video` (its README says how) and committed, because CI does not render them. `.github/workflows/hub.yml` publishes both at `https://0snug0.github.io/helenite-extras/intro/`, where the site and the README play the video from.

# Demo videos

`demos/<name>-<light|dark>.mp4` are short silent videos of one product demo each (1280 by 720, at most 5 MB), rendered by hand and committed. Nothing publishes them: the site and the README do not play them.

| Name | Shows | Made with |
| --- | --- | --- |
| `theme` | Recolouring the workspace with a CSS snippet | `pnpm --filter @helenite/demos record -- --only theme --publish` |
| `widget` | Making a widget by asking for it, then turning the accent orange | `pnpm --filter @helenite/demos record -- --only widget --publish` |
