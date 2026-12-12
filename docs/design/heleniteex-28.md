# HELENITEEX-28: mobile fallback for design approvals

Approve how a ticket's design approval reaches your phone when you are away from the desktop.

## Why

A ticket session stops on a design approval (`ask` with `review`) and waits in a desktop tab. If you are away, the ticket idles. You want it to move to your phone by itself: wait 5 minutes, then notify you on the Claude mobile app with pictures of the design, and take your answer from there.

## What changes for the user

1. A ticket session opens a design approval. The session is switched to be reachable from mobile (Remote Control on) and the approval tab shows a 5-minute countdown.
2. Answer on the desktop within 5 minutes: nothing else happens.
3. No answer after 5 minutes: the host sends a push notification to the Claude mobile app, carrying the question, the options and images of each mockup in the doc. Your reply there resolves the same pending approval and the session carries on.
4. The first answer wins, desktop or mobile. The other side shows "Answered".

```mockup
title: Approval tab, waiting (normal width)
width: 720
<div class="hel-card">
  <div class="hel-card-head">
    <span class="hel-card-title">Approve this design?</span>
    <span class="hel-badge" title="Sends to your phone in 3:12"><span data-icon="smartphone"></span> 3:12</span>
  </div>
  <div class="hel-card-body">
    <p>docs/design/heleniteex-28.md</p>
    <div class="hel-segmented">
      <button class="hel-segment" aria-pressed="true">Approve</button>
      <button class="hel-segment" aria-pressed="false">Change it</button>
    </div>
  </div>
</div>
```

```mockup
title: Approval tab, sent to phone (narrow)
width: 320
<div class="hel-card">
  <div class="hel-card-head">
    <span class="hel-card-title">Approve this design?</span>
    <span class="hel-badge" title="Sent to your phone at 14:05"><span data-icon="smartphone-check"></span></span>
  </div>
  <div class="hel-card-body">
    <p>docs/design/heleniteex-28.md</p>
    <div class="hel-segmented">
      <button class="hel-segment" aria-pressed="true">Approve</button>
      <button class="hel-segment" aria-pressed="false">Change it</button>
    </div>
  </div>
</div>
```

Look at: the badge sits at the card header's right, icon plus time (icon only once sent, with a tooltip). No new button; nothing shows on a non-ticket ask.

## Decisions

| Decision | Picked | Why / cost |
|---|---|---|
| Where it lives | Host (`core-work-queue` and the `ask` bridge), not this repo | Only the host sees the pending ask and owns timers. Here: agent text only. |
| Mobile channel | Claude Code Remote Control for the session plus the push-notification tool | Reuses the mobile app the user has. A mobile reply arrives as the pending tool result. Cost: depends on Remote Control being signed in; if not, the badge shows an error icon and the ask keeps waiting on desktop. |
| Switch trigger | Any `ask` with `review`, or `ask` marked as approval, in a session started on a ticket | Chat sessions are unchanged. |
| Timeout | 5 minutes, a host setting `approvalMobileFallbackSeconds` (default 300), starts when the tab opens, cancelled on answer | Fixed default, adjustable. |
| Photos | Host renders each `mockup` block in the doc to a PNG (one per block, max 4) and attaches them | Requires a render step; if rendering fails, send text and the doc path. |
| Hooks | No change to `hook-client.mjs` or `hooks.plugin.json` | `PreToolUse` already holds up to 3600 s; the timer is host-side. |
| Empty / non-ticket | No badge | Nothing to show. |

Your call (decided by me, change if wrong): one badge, icon plus countdown; icon only after sending; notify once, not repeatedly.

## UI parts

Reuses `ui.card`, `ui.segmented`, `ui.tooltip`. Lacks a countdown badge: add `ui.badge` with an icon and optional text (small; `hel-badge` is assumed, check it exists before building).

## Files

- Host (outside this repo): `core-work-queue` ticket runner, the `ask` tool handler (timer, mobile send, first-answer-wins), the approval tab view (badge).
- `packages/helenite-cc/prompts/addendum.md`: one line saying approvals in a ticket may be answered from mobile and to keep mockups as `mockup` blocks, since they become the photos.
- `packages/helenite-cc/skills/helenite-notes/SKILL.md`: same note under `ask` review.
- `docs/site/ship/queue.mdx`: document the fallback and the setting.

## Steps

1. Host: mark ticket sessions; on `ask` review, enable Remote Control and start the timer.
2. Host: on timeout, render mockups to PNG, push notification with question, options, images.
3. Host: accept the mobile reply as the ask result; cancel the timer and mark the tab answered; first answer wins.
4. Approval tab: countdown badge and sent state.
5. Update addendum, skill and queue docs.

## Check

- Unit test the timer: cancelled on desktop answer, fires once at 300 s, a late mobile reply is ignored.
- Run a ticket, open an approval, wait: notification arrives with images; answering on mobile resumes the session.
- `view_screenshot` the badge at normal and narrow width, light and dark; Back/Forward unaffected; `plugin_logs` clean; `pnpm check:size`, `pnpm test`.

## Not doing

No SMS or email fallback, no repeat reminders, no change to non-ticket chats.

## Open

Whether Remote Control reaches the mobile app on the user's account. Assumed yes; the build verifies first and reports if not.
