# Helenite logo

Copies of the logo for this repository's README. The masters, with every variant and the colours, live in the Helenite repository at `docs/brand/assets/`.

# Intro video

`intro/helenite-intro.mp4` and `intro/poster.png` are rendered by hand from `packages/intro-video` (its README says how) and committed, because CI does not render them. `.github/workflows/hub.yml` publishes both at `https://0snug0.github.io/helenite-extras/intro/`, where the site and the README play the video from.

# Demo videos

`demos/team-light.mp4` and `demos/team-dark.mp4` are one video, "You have an idea. Agents build it." (55 s, 1280 by 720, with sound): one line to an agent, drawings to approve, a team of agents building the app, then one panel changed by pointing at it. Nothing publishes it: the site and the README do not play it.

It is made with `pnpm --filter @helenite/demos record -- --only team`, which writes `packages/demos/out/team-<light|dark>.mp4`; an approved cut is copied here by hand ([packages/demos](../../packages/demos/README.md), [the design](../design/demo-agent-team.md)).
