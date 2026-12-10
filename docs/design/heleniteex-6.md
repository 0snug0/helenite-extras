# From a one-line idea to an app with widgets

You type an idea; your agent recommends what to make, asks a few questions, draws it, and builds only what you approve. This builds on the widget design **you already approved** on HELENITEEX-5. The new part to approve is the idea flow (HELENITEEX-7).

| Part | Task | Status |
| --- | --- | --- |
| Widgets, reactive by default, animated previews | HELENITEEX-5 | Approved by you; shown here unchanged |
| The idea flow | HELENITEEX-7 | **New, needs your approval** |

## 1. Engineering review

### Approach

Skills, docs, Plugin Studio and one shared part in the apps' UI kit. Nothing new is needed in the Helenite app, and no example app gets built.

- **Widgets (approved):** a guide over side-bar views and note blocks that exist today. Sizes Small, Medium, Large. A reactive app is the whole app at any width; the only cut-down view is a widget. The full design is `docs/design/heleniteex-5.md`.
- **The idea flow (new):** a new skill, `helenite-idea`, is the front door for any new idea. It picks the kind, asks about the options using the same words as the approved design, draws mockups, then hands over to the plugin or app skill. Stretching the plugin skill to cover apps and themes would leave two different flows.

### Risks

| Risk | Answer |
| --- | --- |
| The agent skips the new skill and starts building | The app's standing instructions (`prompts/addendum.md`) and both creator skills' descriptions point to it first |
| It asks too much for a clear request | Anything the request already says is not asked |
| A vault without helenite-extras lacks a tool the build needs | The design check is packed into the scaffolder Helenite ships; guides are linked on GitHub |
| It promises a widget feature that does not exist | The widget guide lists what is missing in the app |
| The two tasks drift apart or collide in the same files | HELENITEEX-7 starts only after HELENITEEX-5 has landed, and uses its names |

### Split

HELENITEEX-5 first, then HELENITEEX-7.

## 2. Design

### New: the idea flow in chat (HELENITEEX-7)

In a new vault, open a chat and type, for example, "I want to create a sports app in Helenite". That is all: it starts the skill, the same as picking **Not sure yet** in Plugin Studio. No form to fill in, no app to install.

The agent works out what you mean (here, an app for following sports scores) and you correct it in the wizard if it guessed wrong.

**Saying "app" does not pick the kind.** People say "app" for anything. The agent leans to a vault app, and recommends a plugin only when it clearly fits better, saying why. You always get the final pick.

| You type | It recommends |
| --- | --- |
| "I want to create a sports app in Helenite" | A vault app: its own screens for scores and teams |
| "Make me an app that counts the words in the note I'm writing" | A plugin: "A vault app can't follow what you type in a note. A plugin can." |
| "An app for tracking the books I've read" | A vault app: it has screens of its own, made from your notes |

```mermaid
flowchart TD
  A[One-line idea] --> B[Agent looks at your vault<br>and recommends a kind, with why]
  B --> C[One short wizard<br>every question has a recommendation]
  C --> D[Design note with drawings:<br>wide, narrow, widgets]
  D --> E{You approve?}
  E -->|Change it| D
  E -->|Approve| F[Build and check]
```

The wizard asks at most four things, and only what your idea does not already answer:

| Step | Asks | For the score example, it recommends |
| --- | --- | --- |
| What to make | Vault app, plugin or theme, asked even if you said "app" | A vault app: it has screens and data of its own |
| What it does | Features, pick several | Follow teams, today's scores, game details |
| What screens is it for? and Add a widget? | Reactive, Desktop only, Mobile only; widget Small, Medium, Large | Reactive, with Small and Medium widgets |
| Where the information comes from | Your notes, a web service, typed by hand | A web service, and says if it needs a key |

A theme is only asked the first two.

### New: Plugin Studio's Create page (HELENITEEX-7)

#### Step 1: What to make (idea flow)

A new first choice, **Not sure yet**, selected by default.

```mockup
title: Step 1, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-choice-list" role="listbox">
    <div class="hel-choice is-selected" role="option" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Not sure yet</span></div><div class="hel-choice-detail">Describe your idea. Your agent recommends what to make and draws it for you to approve.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Plugin</span></div><div class="hel-choice-detail">Runs inside Helenite: views, commands, code blocks, settings.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Vault app</span></div><div class="hel-choice-detail">A sandboxed app in this vault, made from your notes.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Theme</span></div><div class="hel-choice-detail">A stylesheet for light and dark.</div></div></div>
  </div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

```mockup
title: Step 1, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-choice-list" role="listbox">
    <div class="hel-choice is-selected" role="option" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Not sure yet</span></div><div class="hel-choice-detail">Describe your idea. Your agent recommends what to make and draws it for you to approve.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Plugin</span></div><div class="hel-choice-detail">Runs inside Helenite: views, commands, code blocks, settings.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Vault app</span></div><div class="hel-choice-detail">A sandboxed app in this vault, made from your notes.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Theme</span></div><div class="hel-choice-detail">A stylesheet for light and dark.</div></div></div>
  </div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

#### Step 2: Describe your idea

With "Not sure yet" there are three steps: Kind, Idea, Make. One label and one box, nothing else. While the box is empty, an example inside it rolls upward to the next one every 5 seconds.

```mockup
title: Describe your idea, normal (watch the example roll up)
width: 720
<style>
.idea-box { position: relative; width: 100%; }
.idea-box textarea { width: 100%; }
.idea-roll { position: absolute; top: var(--size-4-2, 8px); left: var(--size-4-3, 12px); right: var(--size-4-3, 12px); height: 3em; overflow: hidden; pointer-events: none; color: var(--text-faint); }
.idea-roll span { position: absolute; inset: 0; transition: transform .5s cubic-bezier(.22,.8,.24,1), opacity .5s; }
.idea-roll span.in { transform: translateY(100%); opacity: 0; }
.idea-roll span.out { transform: translateY(-100%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .idea-roll span { transition: none; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill"><label class="hel-field-label">Describe your idea</label><div class="hel-field-control"><div class="idea-box"><textarea id="idea" class="hel-input" rows="4" aria-label="Describe your idea"></textarea><div id="roll" class="idea-roll" aria-hidden="true"><span>I want to track sports scores</span></div></div></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<script>
const ideas = ["I want to track sports scores", "I want to track my movies", "I want to create a GTA IV user guide", "I want to build a QR code generator", "I want a reading list with ratings", "I want to plan my meals for the week", "I want to track my workouts", "I want a habit tracker", "I want to see my monthly spending", "I want to plan a trip", "I want a Pomodoro timer", "I want to keep my recipes in one place"];
let i = 0;
idea.addEventListener('input', () => { roll.hidden = idea.value !== ''; });
setInterval(() => {
  if (idea.value) return;
  i = (i + 1) % ideas.length;
  const old = roll.lastElementChild;
  const next = document.createElement('span');
  next.textContent = ideas[i];
  next.className = 'in';
  roll.append(next);
  next.getBoundingClientRect();
  next.className = '';
  old.className = 'out';
  setTimeout(() => old.remove(), 600);
}, 5000);
</script>
```

```mockup
title: Describe your idea, narrow, Review pressed while empty
width: 320
<style>
.idea-box { position: relative; width: 100%; }
.idea-box textarea { width: 100%; }
.idea-roll { position: absolute; top: var(--size-4-2, 8px); left: var(--size-4-3, 12px); right: var(--size-4-3, 12px); height: 3em; overflow: hidden; pointer-events: none; color: var(--text-faint); }
.idea-roll span { position: absolute; inset: 0; transition: transform .5s cubic-bezier(.22,.8,.24,1), opacity .5s; }
.idea-roll span.in { transform: translateY(100%); opacity: 0; }
.idea-roll span.out { transform: translateY(-100%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .idea-roll span { transition: none; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill is-invalid"><label class="hel-field-label">Describe your idea</label><div class="hel-field-control"><div class="idea-box"><textarea id="idea" class="hel-input" rows="4" aria-label="Describe your idea"></textarea><div id="roll" class="idea-roll" aria-hidden="true"><span>I want to track sports scores</span></div></div></div><div class="hel-field-error">Type your idea first.</div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<script>
const ideas = ["I want to track sports scores", "I want to track my movies", "I want to create a GTA IV user guide", "I want to build a QR code generator", "I want a reading list with ratings", "I want to plan my meals for the week", "I want to track my workouts", "I want a habit tracker", "I want to see my monthly spending", "I want to plan a trip", "I want a Pomodoro timer", "I want to keep my recipes in one place"];
let i = 0;
idea.addEventListener('input', () => { roll.hidden = idea.value !== ''; });
setInterval(() => {
  if (idea.value) return;
  i = (i + 1) % ideas.length;
  const old = roll.lastElementChild;
  const next = document.createElement('span');
  next.textContent = ideas[i];
  next.className = 'in';
  roll.append(next);
  next.getBoundingClientRect();
  next.className = '';
  old.className = 'out';
  setTimeout(() => old.remove(), 600);
}, 5000);
</script>
```

#### Step 3: Make

Two buttons replace **Add to the work queue**, for every kind. Hover one to read what it does.

| Button | Tooltip | What happens |
| --- | --- | --- |
| **Quick Create** (main) | "Start now in a chat. Your agent asks a few questions, shows drawings, then builds." | Your agent gets the brief right away |
| **+ Work Queue** | "Add it to your work queue. It is designed and built in the background." | Filed as an initiative, as today |

```mockup
title: Make, normal
width: 720
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
    <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Your agent recommends it</dd></div>
    <div class="hel-kv-row"><dt class="hel-kv-key">Idea</dt><dd class="hel-kv-value">I want to track sports scores inside Helenite</dd></div>
  </dl></div></div>
  <div class="hel-toolbar">
    <button class="hel-button hel-toolbar-end" title="Add it to your work queue. It is designed and built in the background." style="display: inline-flex; align-items: center; gap: var(--size-4-1, 4px)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Work Queue</span></button>
    <button class="hel-button mod-cta" title="Start now in a chat. Your agent asks a few questions, shows drawings, then builds.">Quick Create</button>
  </div>
</div>
```

```mockup
title: Make, narrow, long text
width: 320
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
    <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Your agent recommends it</dd></div>
    <div class="hel-kv-row"><dt class="hel-kv-key">Idea</dt><dd class="hel-kv-value">I want to track sports scores inside Helenite, follow a few teams, and see the score in the side panel while I write</dd></div>
  </dl></div></div>
  <div class="hel-toolbar">
    <button class="hel-button hel-toolbar-end" title="Add it to your work queue. It is designed and built in the background." style="display: inline-flex; align-items: center; gap: var(--size-4-1, 4px)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Work Queue</span></button>
    <button class="hel-button mod-cta" title="Start now in a chat. Your agent asks a few questions, shows drawings, then builds.">Quick Create</button>
  </div>
</div>
```

### New: no more "helenite-extras is" (HELENITEEX-7)

Creating something works with only Helenite, in any vault. The **helenite-extras is** question is gone: the agent uses the scaffolder and the design check built into Helenite.

The Name step, for when you pick a kind yourself:

```mockup
title: Name step, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill"><label class="hel-field-label">Name</label><div class="hel-field-control"><input class="hel-input" placeholder="Reading list"></div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Id</label><div class="hel-field-control"><input class="hel-input" placeholder="reading-list"></div><div class="hel-field-hint">Lowercase letters, digits and hyphens. Left empty, it comes from the name.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Description</label><div class="hel-field-control"><textarea class="hel-input" rows="4"></textarea></div><div class="hel-field-hint">What it should do. It goes into the project, and the agent builds from it.</div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

```mockup
title: Name step, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill"><label class="hel-field-label">Name</label><div class="hel-field-control"><input class="hel-input" placeholder="Reading list"></div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Id</label><div class="hel-field-control"><input class="hel-input" placeholder="reading-list"></div><div class="hel-field-hint">Lowercase letters, digits and hyphens. Left empty, it comes from the name.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Description</label><div class="hel-field-control"><textarea class="hel-input" rows="4"></textarea></div><div class="hel-field-hint">What it should do. It goes into the project, and the agent builds from it.</div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

On the Make step, the terminal command no longer points into a folder either:

```mockup
title: Terminal card, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">In a terminal</div></div><div class="hel-card-body">
  <p>Run this in the vault's folder (it needs Node 22 or later and npm). It writes Apps/Scores, and stops if that is already in use.</p>
  <pre style="overflow-x: auto"><code>npx -y create-helenite@latest 'Apps/Scores' --template app-vite --name 'Scores' --id scores</code></pre>
</div></div></div>
```

```mockup
title: Terminal card, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">In a terminal</div></div><div class="hel-card-body">
  <p>Run this in the vault's folder (it needs Node 22 or later and npm). It writes Apps/Scores, and stops if that is already in use.</p>
  <pre style="overflow-x: auto"><code>npx -y create-helenite@latest 'Apps/Scores' --template app-vite --name 'Scores' --id scores</code></pre>
</div></div></div>
```

### Approved: widget previews (HELENITEEX-5)

```mockup
title: The six previews, playing
width: 720
height: 780
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
.rs { display: flex; justify-content: center; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-secondary); overflow: hidden; box-sizing: border-box; }
.rs-win { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--interactive-accent); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.rs-win i { display: block; flex: none; width: 40px; height: 7px; border-radius: 4px; background: var(--interactive-accent); }
.rs-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 5px; min-height: 0; }
.rs-grid b { flex: 1 1 80px; border-radius: var(--radius-s); border: 1px solid var(--background-modifier-border); background: var(--background-secondary); }
.rs.reactive .rs-win { animation: rsMorph 5s ease-in-out infinite; }
.rs.desktop .rs-grid { flex-wrap: nowrap; }
.rs.desktop .rs-grid b { flex: 0 0 90px; }
.rs.desktop .rs-win { animation: rsSqueeze 5s ease-in-out infinite; }
.rs.mobile .rs-grid { flex-direction: column; flex-wrap: nowrap; width: 64px; align-self: center; }
.rs.mobile .rs-grid b { flex: 1; }
.rs.mobile .rs-win i { align-self: center; }
.rs.mobile .rs-win { animation: rsWiden 5s ease-in-out infinite; }
@keyframes rsMorph { 0%,18% { width: 100%; } 34%,50% { width: 46%; } 66%,82% { width: 28%; border-radius: 16px; } 98%,100% { width: 100%; } }
@keyframes rsSqueeze { 0%,25% { width: 100%; } 55%,85% { width: 28%; border-radius: 16px; border-color: var(--text-error); } 100% { width: 100%; } }
@keyframes rsWiden { 0%,25% { width: 28%; border-radius: 16px; } 55%,85% { width: 100%; } 100% { width: 28%; border-radius: 16px; } }
@media (prefers-reduced-motion: reduce) { .rs .rs-win { animation: none !important; } .rs.reactive .rs-win { width: 46%; } .rs.desktop .rs-win { width: 28%; } }
</style>
<div id="g" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--size-4-4)"></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => ['reactive', 'desktop', 'mobile'].includes(s) ? `<div class="rs ${s}" aria-hidden="true"><div class="rs-win"><i></i><div class="rs-grid"><b></b><b></b><b></b><b></b></div></div></div>` : `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { reactive: ['Reactive', 'The whole app, rearranged for a desktop tab, the side bar or a phone.'], desktop: ['Desktop only', 'Needs a wide window. In the side bar or on a phone it gets cut off.'], mobile: ['Mobile only', 'Built narrow. Works on desktop too, with empty space around it.'],small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
g.innerHTML = Object.keys(TEXT).map((s) => `<div>${scene(s)}<strong>${TEXT[s][0]}</strong><div class="hel-field-hint">${TEXT[s][1]}</div></div>`).join('');
</script>
```

### Approved: Details step (HELENITEEX-5)

When you pick Plugin or Vault app yourself.

```mockup
title: Details, vault app, normal (preview open)
width: 720
height: 920
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
.rs { display: flex; justify-content: center; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-secondary); overflow: hidden; box-sizing: border-box; }
.rs-win { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--interactive-accent); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.rs-win i { display: block; flex: none; width: 40px; height: 7px; border-radius: 4px; background: var(--interactive-accent); }
.rs-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 5px; min-height: 0; }
.rs-grid b { flex: 1 1 80px; border-radius: var(--radius-s); border: 1px solid var(--background-modifier-border); background: var(--background-secondary); }
.rs.reactive .rs-win { animation: rsMorph 5s ease-in-out infinite; }
.rs.desktop .rs-grid { flex-wrap: nowrap; }
.rs.desktop .rs-grid b { flex: 0 0 90px; }
.rs.desktop .rs-win { animation: rsSqueeze 5s ease-in-out infinite; }
.rs.mobile .rs-grid { flex-direction: column; flex-wrap: nowrap; width: 64px; align-self: center; }
.rs.mobile .rs-grid b { flex: 1; }
.rs.mobile .rs-win i { align-self: center; }
.rs.mobile .rs-win { animation: rsWiden 5s ease-in-out infinite; }
@keyframes rsMorph { 0%,18% { width: 100%; } 34%,50% { width: 46%; } 66%,82% { width: 28%; border-radius: 16px; } 98%,100% { width: 100%; } }
@keyframes rsSqueeze { 0%,25% { width: 100%; } 55%,85% { width: 28%; border-radius: 16px; border-color: var(--text-error); } 100% { width: 100%; } }
@keyframes rsWiden { 0%,25% { width: 28%; border-radius: 16px; } 55%,85% { width: 100%; } 100% { width: 28%; border-radius: 16px; } }
@media (prefers-reduced-motion: reduce) { .rs .rs-win { animation: none !important; } .rs.reactive .rs-win { width: 46%; } .rs.desktop .rs-win { width: 28%; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What screens is it for?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="scr" name="screens" value="reactive" type="radio" checked><span class="hel-check-body"><span class="hel-check-text">Reactive <span class="hel-badge is-accent">Recommended</span></span><span class="hel-check-detail">Fits any width: desktop, side bar and phone.</span></span></label><button class="hel-button is-icon peek" data-s="reactive" aria-label="Show what Reactive looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="desktop" type="radio"><span class="hel-check-body"><span class="hel-check-text">Desktop only</span><span class="hel-check-detail">Wide windows only. Pick this only if you are sure.</span></span></label><button class="hel-button is-icon peek" data-s="desktop" aria-label="Show what Desktop only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="mobile" type="radio"><span class="hel-check-body"><span class="hel-check-text">Mobile only</span><span class="hel-check-detail">Made for phones. Works on desktop, with space around.</span></span></label><button class="hel-button is-icon peek" data-s="mobile" aria-label="Show what Mobile only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-callout is-warning" id="warn" hidden>In the side bar or on a phone this will be hard to use. Reactive fits all of them.</div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => ['reactive', 'desktop', 'mobile'].includes(s) ? `<div class="rs ${s}" aria-hidden="true"><div class="rs-win"><i></i><div class="rs-grid"><b></b><b></b><b></b><b></b></div></div></div>` : `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { reactive: ['Reactive', 'The whole app, rearranged for a desktop tab, the side bar or a phone.'], desktop: ['Desktop only', 'Needs a wide window. In the side bar or on a phone it gets cut off.'], mobile: ['Mobile only', 'Built narrow. Works on desktop too, with empty space around it.'],small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
document.querySelectorAll('.scr').forEach((r) => r.addEventListener('change', () => { warn.hidden = r.value !== 'desktop'; }));
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
show(document.querySelector('.peek[data-s="reactive"]'));
</script>
```

```mockup
title: Details, vault app, narrow, Desktop only picked (warning)
width: 320
height: 1040
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
.rs { display: flex; justify-content: center; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-secondary); overflow: hidden; box-sizing: border-box; }
.rs-win { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--interactive-accent); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.rs-win i { display: block; flex: none; width: 40px; height: 7px; border-radius: 4px; background: var(--interactive-accent); }
.rs-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 5px; min-height: 0; }
.rs-grid b { flex: 1 1 80px; border-radius: var(--radius-s); border: 1px solid var(--background-modifier-border); background: var(--background-secondary); }
.rs.reactive .rs-win { animation: rsMorph 5s ease-in-out infinite; }
.rs.desktop .rs-grid { flex-wrap: nowrap; }
.rs.desktop .rs-grid b { flex: 0 0 90px; }
.rs.desktop .rs-win { animation: rsSqueeze 5s ease-in-out infinite; }
.rs.mobile .rs-grid { flex-direction: column; flex-wrap: nowrap; width: 64px; align-self: center; }
.rs.mobile .rs-grid b { flex: 1; }
.rs.mobile .rs-win i { align-self: center; }
.rs.mobile .rs-win { animation: rsWiden 5s ease-in-out infinite; }
@keyframes rsMorph { 0%,18% { width: 100%; } 34%,50% { width: 46%; } 66%,82% { width: 28%; border-radius: 16px; } 98%,100% { width: 100%; } }
@keyframes rsSqueeze { 0%,25% { width: 100%; } 55%,85% { width: 28%; border-radius: 16px; border-color: var(--text-error); } 100% { width: 100%; } }
@keyframes rsWiden { 0%,25% { width: 28%; border-radius: 16px; } 55%,85% { width: 100%; } 100% { width: 28%; border-radius: 16px; } }
@media (prefers-reduced-motion: reduce) { .rs .rs-win { animation: none !important; } .rs.reactive .rs-win { width: 46%; } .rs.desktop .rs-win { width: 28%; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What screens is it for?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="scr" name="screens" value="reactive" type="radio"><span class="hel-check-body"><span class="hel-check-text">Reactive <span class="hel-badge is-accent">Recommended</span></span><span class="hel-check-detail">Fits any width: desktop, side bar and phone.</span></span></label><button class="hel-button is-icon peek" data-s="reactive" aria-label="Show what Reactive looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="desktop" type="radio" checked><span class="hel-check-body"><span class="hel-check-text">Desktop only</span><span class="hel-check-detail">Wide windows only. Pick this only if you are sure.</span></span></label><button class="hel-button is-icon peek" data-s="desktop" aria-label="Show what Desktop only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="mobile" type="radio"><span class="hel-check-body"><span class="hel-check-text">Mobile only</span><span class="hel-check-detail">Made for phones. Works on desktop, with space around.</span></span></label><button class="hel-button is-icon peek" data-s="mobile" aria-label="Show what Mobile only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-callout is-warning" id="warn">In the side bar or on a phone this will be hard to use. Reactive fits all of them.</div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => ['reactive', 'desktop', 'mobile'].includes(s) ? `<div class="rs ${s}" aria-hidden="true"><div class="rs-win"><i></i><div class="rs-grid"><b></b><b></b><b></b><b></b></div></div></div>` : `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { reactive: ['Reactive', 'The whole app, rearranged for a desktop tab, the side bar or a phone.'], desktop: ['Desktop only', 'Needs a wide window. In the side bar or on a phone it gets cut off.'], mobile: ['Mobile only', 'Built narrow. Works on desktop too, with empty space around it.'],small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
document.querySelectorAll('.scr').forEach((r) => r.addEventListener('change', () => { warn.hidden = r.value !== 'desktop'; }));
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
</script>
```

```mockup
title: Details, plugin, normal
width: 720
height: 960
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
.rs { display: flex; justify-content: center; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-secondary); overflow: hidden; box-sizing: border-box; }
.rs-win { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--interactive-accent); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.rs-win i { display: block; flex: none; width: 40px; height: 7px; border-radius: 4px; background: var(--interactive-accent); }
.rs-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 5px; min-height: 0; }
.rs-grid b { flex: 1 1 80px; border-radius: var(--radius-s); border: 1px solid var(--background-modifier-border); background: var(--background-secondary); }
.rs.reactive .rs-win { animation: rsMorph 5s ease-in-out infinite; }
.rs.desktop .rs-grid { flex-wrap: nowrap; }
.rs.desktop .rs-grid b { flex: 0 0 90px; }
.rs.desktop .rs-win { animation: rsSqueeze 5s ease-in-out infinite; }
.rs.mobile .rs-grid { flex-direction: column; flex-wrap: nowrap; width: 64px; align-self: center; }
.rs.mobile .rs-grid b { flex: 1; }
.rs.mobile .rs-win i { align-self: center; }
.rs.mobile .rs-win { animation: rsWiden 5s ease-in-out infinite; }
@keyframes rsMorph { 0%,18% { width: 100%; } 34%,50% { width: 46%; } 66%,82% { width: 28%; border-radius: 16px; } 98%,100% { width: 100%; } }
@keyframes rsSqueeze { 0%,25% { width: 100%; } 55%,85% { width: 28%; border-radius: 16px; border-color: var(--text-error); } 100% { width: 100%; } }
@keyframes rsWiden { 0%,25% { width: 28%; border-radius: 16px; } 55%,85% { width: 100%; } 100% { width: 28%; border-radius: 16px; } }
@media (prefers-reduced-motion: reduce) { .rs .rs-win { animation: none !important; } .rs.reactive .rs-win { width: 46%; } .rs.desktop .rs-win { width: 28%; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label></div></div></div><div class="hel-field"><label class="hel-field-label">What screens is it for?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="scr" name="screens" value="reactive" type="radio" checked><span class="hel-check-body"><span class="hel-check-text">Reactive <span class="hel-badge is-accent">Recommended</span></span><span class="hel-check-detail">Fits any width: desktop, side bar and phone.</span></span></label><button class="hel-button is-icon peek" data-s="reactive" aria-label="Show what Reactive looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="desktop" type="radio"><span class="hel-check-body"><span class="hel-check-text">Desktop only</span><span class="hel-check-detail">Wide windows only. Pick this only if you are sure.</span></span></label><button class="hel-button is-icon peek" data-s="desktop" aria-label="Show what Desktop only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="mobile" type="radio"><span class="hel-check-body"><span class="hel-check-text">Mobile only</span><span class="hel-check-detail">Made for phones. Works on desktop, with space around.</span></span></label><button class="hel-button is-icon peek" data-s="mobile" aria-label="Show what Mobile only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-callout is-warning" id="warn" hidden>In the side bar or on a phone this will be hard to use. Reactive fits all of them.</div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill" id="shows"><label class="hel-field-label">What should the widget show?</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Small: the score&#10;Medium: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Left empty, your agent suggests it.</div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => ['reactive', 'desktop', 'mobile'].includes(s) ? `<div class="rs ${s}" aria-hidden="true"><div class="rs-win"><i></i><div class="rs-grid"><b></b><b></b><b></b><b></b></div></div></div>` : `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { reactive: ['Reactive', 'The whole app, rearranged for a desktop tab, the side bar or a phone.'], desktop: ['Desktop only', 'Needs a wide window. In the side bar or on a phone it gets cut off.'], mobile: ['Mobile only', 'Built narrow. Works on desktop too, with empty space around it.'],small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
document.querySelectorAll('.scr').forEach((r) => r.addEventListener('change', () => { warn.hidden = r.value !== 'desktop'; }));
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
</script>
```

```mockup
title: Details, plugin, narrow
width: 320
height: 1100
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
.rs { display: flex; justify-content: center; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-secondary); overflow: hidden; box-sizing: border-box; }
.rs-win { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--interactive-accent); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.rs-win i { display: block; flex: none; width: 40px; height: 7px; border-radius: 4px; background: var(--interactive-accent); }
.rs-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 5px; min-height: 0; }
.rs-grid b { flex: 1 1 80px; border-radius: var(--radius-s); border: 1px solid var(--background-modifier-border); background: var(--background-secondary); }
.rs.reactive .rs-win { animation: rsMorph 5s ease-in-out infinite; }
.rs.desktop .rs-grid { flex-wrap: nowrap; }
.rs.desktop .rs-grid b { flex: 0 0 90px; }
.rs.desktop .rs-win { animation: rsSqueeze 5s ease-in-out infinite; }
.rs.mobile .rs-grid { flex-direction: column; flex-wrap: nowrap; width: 64px; align-self: center; }
.rs.mobile .rs-grid b { flex: 1; }
.rs.mobile .rs-win i { align-self: center; }
.rs.mobile .rs-win { animation: rsWiden 5s ease-in-out infinite; }
@keyframes rsMorph { 0%,18% { width: 100%; } 34%,50% { width: 46%; } 66%,82% { width: 28%; border-radius: 16px; } 98%,100% { width: 100%; } }
@keyframes rsSqueeze { 0%,25% { width: 100%; } 55%,85% { width: 28%; border-radius: 16px; border-color: var(--text-error); } 100% { width: 100%; } }
@keyframes rsWiden { 0%,25% { width: 28%; border-radius: 16px; } 55%,85% { width: 100%; } 100% { width: 28%; border-radius: 16px; } }
@media (prefers-reduced-motion: reduce) { .rs .rs-win { animation: none !important; } .rs.reactive .rs-win { width: 46%; } .rs.desktop .rs-win { width: 28%; } }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label></div></div></div><div class="hel-field"><label class="hel-field-label">What screens is it for?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="scr" name="screens" value="reactive" type="radio" checked><span class="hel-check-body"><span class="hel-check-text">Reactive <span class="hel-badge is-accent">Recommended</span></span><span class="hel-check-detail">Fits any width: desktop, side bar and phone.</span></span></label><button class="hel-button is-icon peek" data-s="reactive" aria-label="Show what Reactive looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="desktop" type="radio"><span class="hel-check-body"><span class="hel-check-text">Desktop only</span><span class="hel-check-detail">Wide windows only. Pick this only if you are sure.</span></span></label><button class="hel-button is-icon peek" data-s="desktop" aria-label="Show what Desktop only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="scr" name="screens" value="mobile" type="radio"><span class="hel-check-body"><span class="hel-check-text">Mobile only</span><span class="hel-check-detail">Made for phones. Works on desktop, with space around.</span></span></label><button class="hel-button is-icon peek" data-s="mobile" aria-label="Show what Mobile only looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-callout is-warning" id="warn" hidden>In the side bar or on a phone this will be hard to use. Reactive fits all of them.</div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill" id="shows"><label class="hel-field-label">What should the widget show?</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Small: the score&#10;Medium: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Left empty, your agent suggests it.</div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => ['reactive', 'desktop', 'mobile'].includes(s) ? `<div class="rs ${s}" aria-hidden="true"><div class="rs-win"><i></i><div class="rs-grid"><b></b><b></b><b></b><b></b></div></div></div>` : `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { reactive: ['Reactive', 'The whole app, rearranged for a desktop tab, the side bar or a phone.'], desktop: ['Desktop only', 'Needs a wide window. In the side bar or on a phone it gets cut off.'], mobile: ['Mobile only', 'Built narrow. Works on desktop too, with empty space around it.'],small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
document.querySelectorAll('.scr').forEach((r) => r.addEventListener('change', () => { warn.hidden = r.value !== 'desktop'; }));
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
</script>
```

### Approved: Make step with widgets (HELENITEEX-5)

```mockup
title: Make step, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Vault app</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Scores</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Screens</dt><dd class="hel-kv-value">Reactive</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Small</li><li>Medium</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Small: the score. Medium: score by quarter. Option: which team.</dd></div></dl></div></div></div>
```

```mockup
title: Make step, narrow, long text
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Screens</dt><dd class="hel-kv-value">Desktop only</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Small</li><li>Medium</li><li>Large</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Small: competition, date, status, logos, records and score. Medium: score by quarter. Large: tabs for each team and team stats. Option: which team.</dd></div></dl></div></div></div>
```

### Decisions to lock

Only the new ones; the widget decisions are already locked. All are my calls.

| Decision | Choice | Instead of |
| --- | --- | --- |
| Where the idea flow starts | Typing the idea in a chat; Plugin Studio offers the same | Only a Plugin Studio form, which a new vault does not have |
| The word "app" (yours) | Not taken as the kind: lean to a vault app, recommend a plugin when it fits better | Always building an app when someone says "app" |
| Idea flow's home | A new skill, `helenite-idea` | Stretching the plugin skill |
| Before building | Always drawings you approve | Building straight from the answers |
| Where the drawings go | A note, `Designs/<Name>.md`, in your vault | Only in chat |
| Wizard default | "Not sure yet", first in the list | Plugin preselected |
| Step 2 wording (yours) | Only "Describe your idea", with a changing example | A heading, a label, a fixed example and a hint |
| Make buttons (yours) | "Quick Create" and "+ Work Queue", with tooltips | One "Add to the work queue" button and a paragraph |
| Finding the tools (yours) | Built into Helenite; the terminal command downloads them with `npx` | Asking where helenite-extras is |

**Not doing:** no sports or other example app, and no "New app" button on an empty vault (that is in the Helenite app).

## 3. Tasks

| Task | What | Needs first |
| --- | --- | --- |
| HELENITEEX-5 | Widgets, reactive by default and previews | Nothing; ready to build |
| HELENITEEX-7 | The idea flow: new skill, and "Not sure yet" in the wizard | HELENITEEX-5 |

### HELENITEEX-5: widgets

Build from `docs/design/heleniteex-5.md`, "Build plan", steps 1 to 11. Nothing here changes it.

### HELENITEEX-7: the idea flow

Read `docs/design/heleniteex-5.md` first and build on what it landed (`widgets.md`, `SCREENS`, `WIDGET_SIZES`). `skills/` is `packages/helenite-cc/skills/`, `studio/` is `packages/plugin-studio/src/`.

1. New `skills/helenite-idea/SKILL.md`. Description: use first when someone describes something they want in Helenite, such as "I want to create a sports app in Helenite" or "I want to track…", or asks to make a new app, plugin or theme. It stays general: no sports wording beyond one example line. Steps:
   - **Interpret**: turn the one line into a short statement of what it will do ("a sports app" means following sports scores). Say it in the wizard's context so the user can correct it; do not ask them to rephrase.
   - **Look**: read the idea, the `[Helenite]` line and the vault's notes. Check `catalog.json` and existing apps in case it already exists. No questions yet.
   - **Recommend a kind, with one reason**: vault app for screens or data of its own; plugin to change how Helenite or notes behave (code block, command, status bar); theme for looks only; an Apps launcher entry (`apps_add_entry`) for quick access to something. The word "app" in the request does not choose the kind: when both would work, recommend a vault app; recommend a plugin, and say why in plain words, only when the idea needs what an app cannot do. The wizard still asks "What to make", unless the user insisted on a kind (for example "it must be a plugin").
   - **One wizard** (`mcp__helenite__wizard`), up to the four steps in the table above, skipping what the request already answers; every choice has a recommendation first, with `recommended: true`; one free-text field for other ideas. Screens defaults to Reactive.
   - **Design note** `Designs/<Name>.md`, following `helenite-docs`: it opens with the recommendation in one sentence, then `mockup` blocks of the wide view, the narrow view (reactive: the whole app rearranged, nothing removed; desktop only needs none) and each widget size (rules from `../helenite-plugin-creator/widgets.md`), then what needs a key or does not exist yet. A theme draws a sample screen in light and dark.
   - **Approve** with `mcp__helenite__ask` and `review`; in a queue session, through `queue_close` questions. Build nothing before approval.
   - **Hand over**: app to `helenite-app-frameworks`, plugin to `helenite-plugin-creator` (its brief and wizard already answered), theme to the theme guide (`https://github.com/0snug0/helenite-extras/blob/main/docs/dev/themes.md`, since the vault has no copy); then `helenite-build-workflow`.
2. `packages/helenite-cc/prompts/addendum.md`: a new idea loads `helenite-idea` first. Remove the rule that anything called an app "is a vault app" (that bullet applies only once the kind is settled), and replace its "propose the app's sections, then build" sentence and the plugin-from-an-idea bullet accordingly. The description of `helenite-app-frameworks` ("load this FIRST for any new app") changes to match.
3. `skills/helenite-app-frameworks/SKILL.md`, `skills/helenite-plugin-creator/SKILL.md` (descriptions and a first line) and `skills/helenite-build-workflow/SKILL.md` (step 1): point to `helenite-idea` for a new idea without an approved design.
4. `packages/helenite-cc/test/plugin.test.mjs`: add the skill to the list, raise the skill count to 12, and assert it names the wizard, `mockup`, `recommended`, the approval step and the rule about the word "app", and that the addendum names it and no longer says an app request "is a vault app".
5. `studio/create/model.js`: `KINDS` gains `{ value: "idea", text: "Not sure yet" }` first and as `emptyForm`'s kind; `stepsOf("idea")` is `kind, about, make`; `project` requires only a description (`errors.description`), no name, id or folder; `reachable` honours it.
6. `studio/create/brief.js`: for `idea`, a short brief (the idea word for word, "Load the helenite-idea skill", no scaffold command); `initiativeTitle` is "Make: <first line of the idea, at most 60 characters>".
7. `studio/pages/Create.jsx` (default kind, step label "Idea", no step heading on the idea step, error check), `pages/create/fields.js` (`drawAbout` for an idea), `pages/create/make.js` (two summary rows for an idea, no terminal or Load cards).
8. `docs/dev/getting-started.md`: a short "Start from an idea" section at the top, outside the run `sh` blocks. `packages/plugin-studio/app.md`: mention the idea choice. Run `node scripts/plugin-studio-docs.mjs`.
9. Tests: `test/plugin-studio-create.test.mjs` (idea steps, required description, brief) and `packages/plugin-studio/test/app.test.jsx` (walk the three steps; tests that relied on Plugin being the default say `kind=plugin`).

10. Remove the "helenite-extras is" question: `REPOS`, `repo` in `emptyForm` and `project` (`studio/create/model.js`), the field in `pages/create/fields.js`, and its stored value in `pages/Create.jsx`. Leave the Check page as it is: it asks nothing.
11. `studio/create/commands.js`: the terminal command runs `npx -y create-helenite@latest` with the same flags; drop `needsInstall` and the `pnpm install`. `pages/create/make.js`: "it needs Node 22 or later and npm".
12. `studio/create/brief.js`: no repository paths. The scaffold step says to run the create-helenite built into Helenite (the `helenite-app-frameworks` skill says where) with the flags shown; guides and the design-system reference are GitHub links; the check is `node <create-helenite>/vendor/scripts/design-check.mjs <folder>`.
13. `packages/create-helenite/vendor.mjs`: bundle `scripts/design-check.mjs` (with `packages/plugin-studio/src/check`) into `vendor/scripts/design-check.mjs` with esbuild. In `skills/helenite-apps`, `helenite-plugins` and `helenite-app-frameworks`, name that path first and the checkout path second.
14. Tests: `test/plugin-studio-create.test.mjs` runs the shown command with the repository's `bin.mjs` in place of `npx -y create-helenite@latest`, and asserts no brief or command contains `packages/create-helenite` or `extras/`; one test runs the vendored design check from a folder outside the repository.

15. The idea step (`pages/create/fields.js`): one `field` labelled "Describe your idea" with no hint, and no `sectionHeading` title above it (`Create.jsx`). The error is "Type your idea first." Every 5 seconds the example rolls upward (the old one slides up and fades as the next slides in from below, about 0.5 s, as in the mockup: an `aria-hidden` overlay on the textarea, since a native placeholder cannot animate; the textarea keeps an `aria-label`) through a list in a new `studio/create/ideas.js`: "I want to track sports scores"; "I want to track my movies"; "I want to create a GTA IV user guide"; "I want to build a QR code generator"; "I want a reading list with ratings"; "I want to plan my meals for the week"; "I want to track my workouts"; "I want a habit tracker"; "I want to see my monthly spending"; "I want to plan a trip"; "I want a Pomodoro timer"; "I want to keep my recipes in one place". It starts at a random one, shows and rotates only while the box is empty, does not move under `prefers-reduced-motion`, and the timer is cleared when the step goes away.
16. `pages/create/make.js`, every kind: remove the "With the work queue" card and its paragraph. A `toolbar` under the summary holds `+ Work Queue` (`button`, Lucide icon `plus` drawn thin and centred on the text, text "Work Queue"; never a typed "+") and `Quick Create` (primary, icon `zap`), each with the tooltip in the table above as its `title`. Quick Create calls `api.agent.ask(brief(p))`; + Work Queue calls `api.agent.ask(initiativeRequest(p))`. After either, both go and a success `callout` says "Sent to your agent. Follow it in the chat." or "Filed in the work queue. Follow it on the board." A failure shows today's danger callout. Update `app.md` (it says "Send to agent") and `app.test.jsx`.

**How to check:** `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`, `node scripts/design-check.mjs packages/plugin-studio`; the new Create screens at normal and narrow width, light and dark; Back and Forward walk the steps. In an empty vault with no helenite-extras in it, with the new skills, type an idea unrelated to sports that calls itself an "app" but suits a plugin, and confirm a plugin is recommended with the reason. Then type a plain "I want to create a … app in Helenite" and confirm: a recommended kind with a reason, a wizard with recommendations, a design note with drawings, and nothing built before approval. If the build session cannot load its own skills, say so and leave that run to the user.
