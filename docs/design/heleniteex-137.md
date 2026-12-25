# Tell me when it is done

A notification on your Mac when a session you started finishes, so you can work elsewhere meanwhile. **To approve it, move its ticket to Up next.**

## Why

Helenite tells you when an agent asks something: "Sends a native notification when Claude needs your input" (`docs/site/agents/inbox.mdx`). When it simply finishes, only the dot on its tab changes. If you gave it twenty minutes of work and went to your mail, you go back now and then to look, or find out an hour later.

Work queue tickets do not have this gap: a finished ticket that needs you is in the Inbox. A session you started yourself is not.

## What changes

- When a session you started finishes its turn, your Mac shows a notification. A click brings Helenite to the front with that session open.
- Only while Helenite is not in front, and only when the session worked for a minute or more.
- A session that stops to ask you something notifies as it does today, not twice.

| The notification | Example |
| --- | --- |
| Title | Compare the three cabins |
| Text | Done after 12 minutes, in Trips |

The Mac draws the notification, so the only new screen is a settings page.

```mockup
title: Settings (switch the first row off and on)
width: 640
height: 260
<style>.s{padding:var(--size-4-4)}.s>.setting-item:first-child{border-top:0}.s #more .setting-item{border-top:1px solid var(--background-modifier-border)}</style><div class="s"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Tell me when a session finishes</div><div class="setting-item-description">A notification on your Mac, while Helenite is not in front. Click it to open the session.</div></div><div class="setting-item-control"><div class="checkbox-container is-enabled" id="mainT"><input type="checkbox" checked aria-label="Tell me when a session finishes"></div></div></div><div id="more"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Only after it worked for</div><div class="setting-item-description">Short answers do not notify you.</div></div><div class="setting-item-control"><select class="dropdown hel-select" aria-label="Only after it worked for"><option>Any time</option><option selected>1 minute</option><option>5 minutes</option><option>15 minutes</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Sessions agents start, too</div><div class="setting-item-description">Scheduled runs and other sessions you did not start. Work queue tickets are never included.</div></div><div class="setting-item-control"><div class="checkbox-container" id="others"><input type="checkbox" aria-label="Sessions agents start, too"></div></div></div></div></div><script>
for(const t of [mainT,others])t.addEventListener('click',(e)=>{e.preventDefault();const on=t.classList.toggle('is-enabled');if(t===mainT)more.hidden=!on;});
</script>
```

Look at the first row: the two others go away with it.

```mockup
title: The same settings, narrow
width: 380
height: 360
<style>.s{padding:var(--size-4-4)}.s>.setting-item:first-child{border-top:0}.s #more .setting-item{border-top:1px solid var(--background-modifier-border)}</style><div class="s"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Tell me when a session finishes</div><div class="setting-item-description">A notification on your Mac, while Helenite is not in front. Click it to open the session.</div></div><div class="setting-item-control"><div class="checkbox-container is-enabled" id="mainT"><input type="checkbox" checked aria-label="Tell me when a session finishes"></div></div></div><div id="more"><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Only after it worked for</div><div class="setting-item-description">Short answers do not notify you.</div></div><div class="setting-item-control"><select class="dropdown hel-select" aria-label="Only after it worked for"><option>Any time</option><option selected>1 minute</option><option>5 minutes</option><option>15 minutes</option></select></div></div><div class="setting-item"><div class="setting-item-info"><div class="setting-item-name">Sessions agents start, too</div><div class="setting-item-description">Scheduled runs and other sessions you did not start. Work queue tickets are never included.</div></div><div class="setting-item-control"><div class="checkbox-container" id="others"><input type="checkbox" aria-label="Sessions agents start, too"></div></div></div></div></div><script>
for(const t of [mainT,others])t.addEventListener('click',(e)=>{e.preventDefault();const on=t.classList.toggle('is-enabled');if(t===mainT)more.hidden=!on;});
</script>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | A notification from the Mac | A line in the Inbox. That is for agents that are stuck |
| While Helenite is in front | Nothing. The tab's dot already turns to Idle | A message over what you are reading |
| Shortest work | 1 minute, and you can change it | Every turn, which is noise in a quick back and forth |
| Which sessions | The ones you started. Those started by agents are a switch, off at first | All of them |
| Work queue tickets | Never | One for each ticket: a night of tickets would leave thirty |
| Stopped by you, or closed | No notification | "Done" for something you ended |
| Several finish together | One each. The Mac groups them | A summary you must open to understand |
| Session without a title | "Session", with the same text | An id |

## Where it is built

A plugin in this repository, `catalog/plugins/done-alerts`. Checked in the code of the helenite repository:

- `window.helenite.agent.onStatus` reports each session as `busy`, `waiting` or `idle`, with the reason (`packages/agent-bridge/src/status.ts`). A finished turn is `idle` with the reason `Stop`, or `chat view` for agents other than Claude Code. The Sessions list listens the same way (`plugins/core-chats/src/main.ts`).
- `window.helenite.app.notify(title, body, onClick)` shows the notification and runs the click with Helenite in front (`apps/desktop/src/preload/notify.ts`). The Inbox uses it.
- A session's note holds its title, and `origin` when a ticket or an agent started it.

Both calls are Helenite's own, not a documented API, so the plugin checks for each and does nothing when it is missing.

The main risk is saying "done" too early: an agent can end its turn while its helpers still work, and go on when they report back. The plugin waits ten seconds, and does not notify while `agent.subagents()` lists one that is running for that session.

## Not in the first version

A sound of its own, notifications on a phone, the agent's last words in the text, and a switch for one session.
