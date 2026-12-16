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

A waiting condition (in line, waiting for room, paused for load, blocked by a named ticket, waiting for its initiative, offered to another vault) is fine when the card names what it waits on.

## Steps

1. Read the track: `readTracks` (`tracks.ts`) or the vault's `.state/tracks.json`. Note each stage, its kind and its runner.
2. File a test ticket on the track with `queue_add` (title `Track check: <track id>`, a one-line body that changes a single text file in a scratch branch). Put it on the track with `queue_update`. Mark it so it is easy to drop later.
3. For each stage in order, drive the ticket to it and record the condition the card shows (`queue_get`, then the card's line). Record the stage, the status, the condition and the reason text.
4. At each stop, classify it with the table above. Stop the run at the first unacceptable stop and report it.
5. Test the paths a track can take: the initiative join at each stage (a task added to an open initiative), and a comment answered at the design review.
6. Drop the test ticket with `queue_update` (status dropped) when done. Do not leave it running.

## Output

One row per stage:

| Track | Stage | Entry | Condition shown | Reason text | Acceptable? |
|---|---|---|---|---|---|

Then one line: `PASS` when every row is acceptable, else `FAIL` with the first unacceptable row and its cause.

## Passing a new track

A track passes when every stage of the track, for a test ticket that reaches it, ends on an acceptable condition at every stop, and each stop names its reason on the card. Run it on the default tracks too (quick fix, feature, design first, UI tweak, investigate, docs) to confirm the check itself still reads them correctly.
