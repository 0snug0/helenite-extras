---
name: helenite-track-check
description: Test a Helenite work queue track before it is used. Runs a test ticket through every stage of the track and fails on any stop that is not acceptable (only a design review the user approves, or a question about how the app should work). Use when a track is added or changed, or to check the agent-decides and prototypes tracks.
argument-hint: "<track id>"
---

# Track check

Every new track must pass this before a ticket is put on it. It proves that each stage moves on by itself, and that nothing stops a ticket for a reason that is not allowed.

The rules come from `plugins/core-work-queue/src/stops.ts` (the stop classes) and `docs/design/helenite-615.md` (the audit of the default tracks).

## Acceptable stops

- **A design review** the user must approve (an `ask` stage such as "Design review").
- **A question about how the app should work** (a `needs-user` close whose question is about behaviour, not about git, the queue, a permission or a missing detail the queue could find).

Everything else is a failure, including:

- a ticket in Up next with no action and no reason on its card;
- a stop that names a GitHub problem (conflict, failed check, changes requested, auto-merge off, gh not signed in);
- a stop that names a permission (folder trust, agent may not submit, login expired);
- a ticket held for everyone with no reason shown;
- `failed` / Out of retries, `unreached`, or a comment that never reached a session.

A waiting condition (in line, waiting for room, paused for load, blocked by a named ticket, waiting for its initiative, offered to another project) is fine when the card names what it waits on.

## Steps

1. Read the track list: `DEFAULT_TRACKS` in `tracks.ts` merged with the project's `<Queue>/.state/tracks.json` (top-level `tracks`, or `vaults.<id>.tracks`), as `mergeTracks` does: a same-id entry replaces the default. With the argument `all`, check every track in that list; with none, ask which. If `tracks.json` is missing, record "tracks.json: none". Note each stage, its kind and its runner (an `ask` stage whose runner is `agent` is decided by the agent, so it must not stop at all).
2. File a test ticket on the track with `queue_add` (title prefixed `TRACK-CHECK`, a trivial body that changes one text file). Do this in a scratch project, or the dev build run with `--user-data="$HOME/.helenite-dev"`, never on the user's real queue. Put it on the track with `queue_update`. The prefix is how you find and drop every test ticket later.
3. For each stage in order, drive the ticket to it and record the condition the card shows (`queue_get`, then the card's line). Record the stage, the status, the condition and the reason text.
4. At each stop, classify it. `isAcceptableStop(condition, askKind)` in `stops.ts` is the rule: moving and waiting conditions pass; `asked` passes only for a design review or an app question; `held`, `unreached` and `failed` fail. Also fail: a GitHub issue that blocks progress, a permission or trust prompt, a toast-only skip (the stage was skipped and only a toast said so), and an Up next ticket with no action and no reason on its card. Record every failure, then go on to the next stage when you can.
5. Known residuals from `docs/design/helenite-615.md` are reported as `known residual`, not as new failures, but still listed: auto-merge off in the repository, a required review, a folder trust prompt, out of retries, and an agent not allowed to submit to Testing. Anything else that fails is new: fix it in the session if it is small, or ticket it if it is large.
6. Test the paths a track can take: the initiative join at each stage (a task added to an open initiative), and a comment answered at the design review.
7. Clean up: drop every `TRACK-CHECK` ticket you made (`queue_update`, status dropped) and close the sessions the check started. Never touch other tickets.

## Output

One row per stage:

| Track | Stage | Entry | Condition shown | Reason text | Acceptable? |
|---|---|---|---|---|---|

Then one line per track: `PASS` when every row is acceptable or a known residual, else `FAIL` with each unacceptable row and its cause. A track that does not exist yet is reported as "not built yet", never as a pass.

## Passing a new track

A track passes when every stage of the track, for a test ticket that reaches it, ends on an acceptable condition at every stop, and each stop names its reason on the card. Run it on the default tracks too (quick fix, feature, design first, UI tweak, investigate, docs) to confirm the check itself still reads them correctly.
