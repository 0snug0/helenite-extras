# Agents inside your apps: three videos

Three short videos in the style of the one at the top of Helenite Site, each showing a different way an agent works inside something you made. **To approve it, move its ticket to Up next.**

## Why

- You asked for more videos like the one at the top of the site, about "all the different ways that the LLM agents can get integrated into their own apps, plugins".
- That video shows an agent *building* an app, and a session started by right-clicking one. It never shows an app or a plugin *using* an agent.
- Your earlier verdict was that one request and one answer is something Claude Code does already. So each story here needs Helenite.

## What changes

No Helenite screen changes. Three new files, about 40 seconds each, with the first video's look, music and typing sounds. All content is made up.

### 1. `button`: put an agent behind a button

```mockup
title: Video 1, about 0:24
width: 900
height: 540
<style>.v{box-sizing:border-box;padding:var(--size-4-6) var(--size-4-8) var(--size-4-8);background:var(--background-secondary);display:grid;gap:var(--size-4-4)}.v h2{margin:0;text-align:center;font-size:var(--h1-size);line-height:1.2}.v-row{display:grid;grid-template-columns:1.3fr 1fr;gap:var(--size-4-4);align-items:start}.v-win{background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);box-shadow:var(--shadow-l);padding:var(--size-4-4);display:grid;gap:var(--size-4-3);min-width:0}.v-win>b{font-size:var(--font-ui-large)}.v .hel-card-body{display:grid;gap:var(--size-4-2)}.v-line{display:flex;justify-content:space-between;align-items:center;gap:var(--size-4-2)}.v-mut{color:var(--text-muted);font-size:var(--font-ui-small)}.v-me{justify-self:end;background:var(--background-modifier-hover);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3)}.v .hel-card-title{flex:1 1 auto}.v-line>:first-child{margin-inline-end:auto}.v-btns{display:flex;flex-wrap:wrap;gap:var(--size-4-2)}</style><div class="v"><h2>Bigger job? Its questions come to you.</h2><div class="v-row"><div class="v-win"><b>Mia’s party</b><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Invitation</div><button class="hel-button is-icon clickable-icon" aria-label="Write it" title="Write it"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></span></button><button class="hel-button is-icon clickable-icon" aria-label="Make a picture" title="Make a picture"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3-9 9"/></svg></span></button></div><div class="hel-card-body"><div>Come and dig for treasure! Saturday at 2, in our garden. Bring boots.</div></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Food</div><button class="hel-button is-icon clickable-icon" aria-label="Plan the food" title="Plan the food"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M9 13v2M15 13v2"/></svg></span></button></div><div class="hel-card-body"><span class="v-mut">Nothing planned yet</span></div></div><div class="hel-card is-compact is-attention"><div class="hel-card-head"><div class="hel-card-title">Question from your agent</div></div><div class="hel-card-body"><div>Any allergies I should plan around?</div><div class="v-btns"><button class="hel-button mod-cta">Answer</button></div></div></div></div><div class="v-win"><b>Plan the food</b><div class="v-me">Plan food for 12 children, for Mia’s party</div><div>Looking at your guest list and the budget.</div><span class="v-mut">Waiting for your answer</span></div></div></div>
```

| Time | On screen | Words |
| --- | --- | --- |
| 0:00 | Title | Put an agent behind a button |
| 0:04 | A party app. The pointer presses the pencil, and the invitation is written in its card. | Press once. The words are written. |
| 0:12 | The picture button: a picture appears above the words. | Or a picture, made for the page. |
| 0:18 | The food button: a session opens beside the app. Its question shows in the app. The pointer presses Answer and picks "No nuts" in Helenite's own dialog. | Bigger job? Its questions come to you. |
| 0:28 | The food list fills in. | The answer lands where you need it. |
| 0:35 | Logo | |

### 2. `sorter`: an agent that starts by itself

```mockup
title: Video 2, about 0:22
width: 900
height: 400
<style>.v{box-sizing:border-box;padding:var(--size-4-6) var(--size-4-8) var(--size-4-8);background:var(--background-secondary);display:grid;gap:var(--size-4-4)}.v h2{margin:0;text-align:center;font-size:var(--h1-size);line-height:1.2}.v-row{display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-4);align-items:start}.v-win{background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);box-shadow:var(--shadow-l);padding:var(--size-4-4);display:grid;gap:var(--size-4-3);min-width:0}.v-win>b{font-size:var(--font-ui-large)}.v .hel-card-body{display:grid;gap:var(--size-4-2)}.v-line{display:flex;justify-content:space-between;align-items:center;gap:var(--size-4-2)}.v-mut{color:var(--text-muted);font-size:var(--font-ui-small)}.v-me{justify-self:end;background:var(--background-modifier-hover);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3)}.v .hel-card-title{flex:1 1 auto}.v-line>:first-child{margin-inline-end:auto}.v-btns{display:flex;flex-wrap:wrap;gap:var(--size-4-2)}</style><div class="v"><h2>It only asks when it is not sure.</h2><div class="v-row"><div class="v-win"><b>Home bills</b><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">This month</div></div><div class="hel-card-body"><div class="v-line"><span>Water</span><span class="v-mut">$48</span><span class="hel-chip is-accent">New</span></div><div class="v-line"><span>Internet</span><span class="v-mut">$60</span><span class="hel-chip is-warning">Due Friday</span></div><div class="v-line"><span>Electricity</span><span class="v-mut">$92</span><span class="hel-chip is-success">Paid</span></div></div></div><span class="v-mut">3 bills, $200</span></div><div class="v-win"><b>Inbox</b><div class="hel-card is-compact is-attention"><div class="hel-card-head"><div class="hel-card-title">Bill sorter</div></div><div class="hel-card-body"><div>Is the paint for home or for work?</div><div class="v-btns"><button class="hel-button mod-cta">Home</button><button class="hel-button">Work</button></div></div></div></div></div></div>
```

| Time | On screen | Words |
| --- | --- | --- |
| 0:00 | Title | Drop it in. It gets done. |
| 0:04 | "Sort every bill I drop in" is typed. "Add Bill sorter?" comes up, and Approve is pressed. | Ask for a helper. You approve it. |
| 0:12 | A bill is dropped in a folder. The agent starts, and the row appears in the app. Two more follow, faster. | A new file wakes it up. |
| 0:21 | One is unclear. The question comes up in the Inbox, and "Home" is picked. | It only asks when it is not sure. |
| 0:28 | The app, with every bill in place. | Your app is up to date. You did not open it. |
| 0:35 | Logo | |

### 3. `desk`: a plugin that brings your agents together

```mockup
title: Video 3, about 0:20
width: 900
height: 510
<style>.v{box-sizing:border-box;padding:var(--size-4-6) var(--size-4-8) var(--size-4-8);background:var(--background-secondary);display:grid;gap:var(--size-4-4)}.v h2{margin:0;text-align:center;font-size:var(--h1-size);line-height:1.2}.v-row{display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-4);align-items:start}.v-win{background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);box-shadow:var(--shadow-l);padding:var(--size-4-4);display:grid;gap:var(--size-4-3);min-width:0}.v-win>b{font-size:var(--font-ui-large)}.v .hel-card-body{display:grid;gap:var(--size-4-2)}.v-line{display:flex;justify-content:space-between;align-items:center;gap:var(--size-4-2)}.v-mut{color:var(--text-muted);font-size:var(--font-ui-small)}.v-me{justify-self:end;background:var(--background-modifier-hover);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3)}.v .hel-card-title{flex:1 1 auto}.v-line>:first-child{margin-inline-end:auto}.v-btns{display:flex;flex-wrap:wrap;gap:var(--size-4-2)}</style><div class="v"><h2>Every question, in one place you designed.</h2><div class="v-row"><div class="v-win"><b>Summer notes</b><div>Lake weekend, 14 to 16 June.</div><div>Ask about the cabin with the boat.</div><div>Mia wants to bring a friend.</div></div><div class="v-win"><b>Front desk</b><div class="hel-card is-compact is-attention"><div class="hel-card-head"><div class="hel-card-title">Trip planner</div></div><div class="hel-card-body"><div>Cabin 4 or cabin 7? Cabin 7 has the boat.</div><div class="v-btns"><button class="hel-button mod-cta">Cabin 7</button><button class="hel-button">Cabin 4</button></div></div></div><div class="hel-card is-compact is-attention"><div class="hel-card-head"><div class="hel-card-title">Bill sorter</div></div><div class="hel-card-body"><div>Is the paint for home or for work?</div><div class="v-btns"><button class="hel-button mod-cta">Home</button><button class="hel-button">Work</button></div></div></div></div></div></div>
```

| Time | On screen | Words |
| --- | --- | --- |
| 0:00 | Title | Make Helenite work your way |
| 0:04 | "Give me a panel with everything my agents need from me" is typed. | Ask for a tool of your own. |
| 0:11 | The panel opens beside a note, with questions from two agents. | Every question, in one place you designed. |
| 0:20 | Both are answered in the panel, without leaving the note. | Answer, and keep writing. |
| 0:28 | "Nothing needs you". Both agents carry on. | They get on with it. |
| 0:35 | Logo | |

### On a phone

```mockup
title: Video 1 at the width of a phone
width: 380
height: 650
<style>.v{box-sizing:border-box;padding:var(--size-4-6) var(--size-4-8) var(--size-4-8);background:var(--background-secondary);display:grid;gap:var(--size-4-4)}.v h2{margin:0;text-align:center;font-size:var(--h1-size);line-height:1.2}.v-row{display:grid;grid-template-columns:1fr;gap:var(--size-4-4);align-items:start}.v-win{background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);box-shadow:var(--shadow-l);padding:var(--size-4-4);display:grid;gap:var(--size-4-3);min-width:0}.v-win>b{font-size:var(--font-ui-large)}.v .hel-card-body{display:grid;gap:var(--size-4-2)}.v-line{display:flex;justify-content:space-between;align-items:center;gap:var(--size-4-2)}.v-mut{color:var(--text-muted);font-size:var(--font-ui-small)}.v-me{justify-self:end;background:var(--background-modifier-hover);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3)}.v .hel-card-title{flex:1 1 auto}.v-line>:first-child{margin-inline-end:auto}.v-btns{display:flex;flex-wrap:wrap;gap:var(--size-4-2)}</style><div class="v"><h2>Bigger job? Its questions come to you.</h2><div class="v-row"><div class="v-win"><b>Mia’s party</b><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Invitation</div><button class="hel-button is-icon clickable-icon" aria-label="Write it" title="Write it"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></span></button><button class="hel-button is-icon clickable-icon" aria-label="Make a picture" title="Make a picture"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3-9 9"/></svg></span></button></div><div class="hel-card-body"><div>Come and dig for treasure! Saturday at 2, in our garden. Bring boots.</div></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Food</div><button class="hel-button is-icon clickable-icon" aria-label="Plan the food" title="Plan the food"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M9 13v2M15 13v2"/></svg></span></button></div><div class="hel-card-body"><span class="v-mut">Nothing planned yet</span></div></div><div class="hel-card is-compact is-attention"><div class="hel-card-head"><div class="hel-card-title">Question from your agent</div></div><div class="hel-card-body"><div>Any allergies I should plan around?</div><div class="v-btns"><button class="hel-button mod-cta">Answer</button></div></div></div></div></div></div>
```

The video itself is one fixed shape, so it only gets smaller on a phone. This checks that the words still read when little else does.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| How many | Three, one idea each | One long video: too much to take in |
| Look | The first video's: dark, large words on top, windows below | The small demo window you turned down |
| Length | About 40 s, one run of the music | 54 s, which repeats part of it |
| Words | Plain: no file names, branches or pull requests | Naming the calls behind each button |
| Icon or text | Icon buttons in the app, words only on answers | |
| When empty | Every window opens with content in it; only "Nothing needs you" is empty, on purpose | |
| Where they go | In the repository only, until you have watched them | Straight onto the site |

## Where it is built

In this repository, in `packages/intro-video`. It draws one video today, so it first learns to draw one by name. The first video must come out the same.

| Shown | What backs it |
| --- | --- |
| Words written in the app | `api.agent.complete`, in `docs/dev/vault-apps.md` and `packages/apps-runtime/src/main/agent.ts` (Helenite) |
| A picture in the app | `api.agent.picture`. It needs an Antigravity plan, so the video's description must say so |
| A session from a button | `api.agent.ask`, which starts a new session |
| Its question in the app | `api.inbox.list` and `api.inbox.open`: the questions of sessions the app started. `open` shows Helenite's answer dialog, so the pick happens there |
| "Add Bill sorter?" and Approve | `docs/site/agents/reusable.mdx` |
| A new file starts the agent | The file trigger, with **Starts by itself** chosen: `docs/site/agents/triggers.mdx` |
| Questions in a plugin's panel | `inbox.mount` with `answer: "inline"`, in `docs/dev/plugins.md` |

Two documented things are **not** shown, because they do not work yet: an app's own scheduled agent jobs (`agentJobs`), and the `agent:tools` permission for plugins, which nothing uses.

## Not in the first version

- Putting them on the site or in the README. You say when.
- Light versions, spoken words, and other languages.
- An agent clicking through your app to check it: a good fourth video.

## As built

HELENITEEX-174 built the three videos in `packages/intro-video` (`src/videos/`), rendered to `docs/brand/demos/agents-<name>.mp4`. Each claim was checked against Helenite's code first, and three parts of the story changed to match it:

| Drawn above | Built | Why |
| --- | --- | --- |
| `sorter`: one bill is dropped, then "two more follow, faster" | The three bills are dropped in together, and the agent wakes once and sorts them all | Helenite drops a file trigger while a session of that agent runs, and inside the trigger's cooldown |
| `sorter`: "Home" and "Work" are buttons on the Inbox row | The Inbox row says who asks and has **Open**; the pick and **Submit** are in the answer dialog | The Inbox lists a question; it is answered in the dialog. "Add Bill sorter?" also shows **Each run** being set to "Starts by itself", which is not the default |
| `desk`: both questions under each other in one narrow panel, answered with one press each | The panel has a column for each agent, and each answer is a pick and **Submit** | Two answer cards are taller than a window of the video, and a column per agent is one `inbox.mount` with a filter each. The answer card always has **Submit** |

Also: the pictures `api.agent.picture` makes are square, so the picture sits beside the invitation's words, not above them. The scenes start on the bars of the music nearest the times above (5.1, 12.6, 17.7 or 20.2, 27.8 and 35.4 s), and each video is 41 s.

The user watched the three and kept none (28 December 2026), so the rendered files were removed from `docs/brand/demos/`. The source stays in `packages/intro-video`, and `render -- <name>` makes a video again.
