# New apps pick their own storage

When someone asks for an app, the agent decides where its data is kept and says so in one sentence. It never asks about databases. **Please approve it.**

## Why

> "I don't want a user to be asked a ton of questions about the database, the agent should just figure out the best way to do it."

Apps can now have a database with no setup (HELENITE-900), but nothing tells the agents to use it. The idea wizard still recommends "Your notes, one note per film", and a new app starts as a list of notes.

## What changes for you

### The wizard

The Information step stays, because it asks where the facts come from, not how they are stored. Its first answer is now **You add it in the app**. "Notes you already have" is recommended only when the agent found such notes in the project. The step is left out when your idea already answers it.

```mockup
title: The Information step
width: 680
<div class="helenite-ask-wrap"><div class="hel-card is-accent" data-ask-card data-kind="wizard" data-status="pending"><div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></span><div class="hel-card-title" data-ask-title>Board games</div></div><div class="hel-card-body"><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text"><div data-ask-context-text><p>I read your idea as: a list of the board games you own, who you played with, and how you liked them. I recommend a project app, because it has screens of its own. Change anything that is wrong.</p></div></div></div><div class="helenite-ask-prompts"><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">1 ✓</span><span class="hel-chip is-default">What to make</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">What should it be?</div><div class="hel-disclosure-summary">Project app</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">2 ✓</span><span class="hel-chip is-default">What it does</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">Which of these?</div><div class="hel-disclosure-summary">Games you own, Plays</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">3 ✓</span><span class="hel-chip is-default">Screens</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">What screens is it for?</div><div class="hel-disclosure-summary">Reactive</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure is-open" data-current><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">4</span><span class="hel-chip is-default">Information</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">Where does the information come from?</div></div></div><div class="hel-card-body"><div class="hel-choice-list" role="listbox"><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">You add it in the app</span><span class="hel-badge is-accent hel-choice-tag">recommended</span></div><div class="hel-choice-detail">You type in each game yourself.</div></div><kbd class="hel-choice-key">1</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Notes you already have</span></div><div class="hel-choice-detail">Reads the notes in a folder you name.</div></div><kbd class="hel-choice-key">2</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">A web service</span></div><div class="hel-choice-detail">Covers and details. Needs a key.</div></div><kbd class="hel-choice-key">3</kbd></div></div></div></div><div class="hel-card is-compact hel-disclosure"><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">5</span><span class="hel-chip is-default">How to build it</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">How should this be built?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div></div></div><div class="hel-card-footer"><div data-ask-actions><button class="hel-button">Decline</button><button class="hel-button is-primary mod-cta" disabled>Submit</button></div></div></div></div>
<script>document.querySelectorAll('.hel-choice').forEach(function (r) { r.addEventListener('click', function () { document.querySelectorAll('.hel-choice').forEach(function (x) { x.classList.toggle('is-selected', x === r); }); }); });</script>
```

Look at step 4: the order, the words and which one is recommended.

```mockup
title: The Information step, narrow
width: 380
<div class="helenite-ask-wrap"><div class="hel-card is-accent" data-ask-card data-kind="wizard" data-status="pending"><div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></span><div class="hel-card-title" data-ask-title>Board games</div></div><div class="hel-card-body"><div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text"><div data-ask-context-text><p>I read your idea as: a list of the board games you own, who you played with, and how you liked them. I recommend a project app, because it has screens of its own. Change anything that is wrong.</p></div></div></div><div class="helenite-ask-prompts"><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">1 ✓</span><span class="hel-chip is-default">What to make</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">What should it be?</div><div class="hel-disclosure-summary">Project app</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">2 ✓</span><span class="hel-chip is-default">What it does</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">Which of these?</div><div class="hel-disclosure-summary">Games you own, Plays</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure" data-answered><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">3 ✓</span><span class="hel-chip is-default">Screens</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">What screens is it for?</div><div class="hel-disclosure-summary">Reactive</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div><div class="hel-card is-compact hel-disclosure is-open" data-current><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">4</span><span class="hel-chip is-default">Information</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">Where does the information come from?</div></div></div><div class="hel-card-body"><div class="hel-choice-list" role="listbox"><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">You add it in the app</span><span class="hel-badge is-accent hel-choice-tag">recommended</span></div><div class="hel-choice-detail">You type in each game yourself.</div></div><kbd class="hel-choice-key">1</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Notes you already have</span></div><div class="hel-choice-detail">Reads the notes in a folder you name.</div></div><kbd class="hel-choice-key">2</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">A web service</span></div><div class="hel-choice-detail">Covers and details. Needs a key.</div></div><kbd class="hel-choice-key">3</kbd></div></div></div></div><div class="hel-card is-compact hel-disclosure"><div class="hel-card-head" role="button"><div class="hel-disclosure-lead"><span class="hel-badge is-accent">5</span><span class="hel-chip is-default">How to build it</span></div><div class="hel-disclosure-heading"><div class="hel-card-title">How should this be built?</div></div></div><div class="hel-disclosure-peek"></div><div class="hel-card-body" hidden></div><div class="hel-card-footer" hidden></div></div></div></div><div class="hel-card-footer"><div data-ask-actions><button class="hel-button">Decline</button><button class="hel-button is-primary mod-cta" disabled>Submit</button></div></div></div></div>
<script>document.querySelectorAll('.hel-choice').forEach(function (r) { r.addEventListener('click', function () { document.querySelectorAll('.hel-choice').forEach(function (x) { x.classList.toggle('is-selected', x === r); }); }); });</script>
```

### The sentence in the design note

Every app's design note gets a short section, **Where your data is kept**, and you approve it with the drawings:

> Your games are kept in a small database inside this project, on this Mac. If you would rather have a note for each game, say so.

For a family app it adds the limit that is true today: "Everyone uses it on this Mac. It can't be opened from other devices yet."

### The app an agent starts from

Today a new app opens as a list of your ten latest notes. It will open as a list you can add to, kept in its own database. The agent then changes it into the app you approved.

```mockup
title: The starter app (press +)
width: 680
height: 260
<style>body {--ds-radius: var(--radius-m, 8px); --ds-radius-sm: var(--radius-s, 6px); --ds-surface: var(--background-primary); --ds-surface-2: var(--background-secondary); --ds-border: var(--background-modifier-border); --ds-hover: var(--background-modifier-hover); --ds-text: var(--text-normal); --ds-muted: var(--text-muted); --ds-accent: var(--interactive-accent); --ds-accent-hover: var(--interactive-accent-hover); --ds-on-accent: var(--text-on-accent); --ds-danger: var(--text-error, var(--color-red)); --ds-success: var(--text-success, var(--color-green)); --ds-ring: color-mix(in srgb, var(--ds-accent) 45%, transparent); --ds-shadow: 0 1px 2px color-mix(in srgb, black 12%, transparent), 0 4px 12px color-mix(in srgb, black 8%, transparent); --ds-gap: var(--size-4-3, 12px);}
.ds-stack { display: flex; flex-direction: column; gap: var(--ds-gap); }
.ds-row { display: flex; align-items: center; gap: var(--ds-gap); flex-wrap: wrap; }
.ds-row.is-between { justify-content: space-between; }
.ds-muted { color: var(--ds-muted); }
.ds-title { margin: 0; font-size: 1.25em; font-weight: var(--font-semibold, 600); letter-spacing: -0.01em; color: var(--ds-text); }
.ds-button { display: inline-flex; align-items: center; justify-content: center; gap: var(--size-2-3, 6px); height: 2.25em; padding: 0 1em; font: inherit; font-weight: var(--font-medium, 500); line-height: 1; color: var(--ds-text); background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: var(--ds-radius-sm); box-shadow: none; cursor: pointer; transition: background-color .12s, border-color .12s, box-shadow .12s; }
.ds-button:hover:not(:disabled) { background: var(--ds-hover); }
.ds-button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ds-ring); }
.ds-button:disabled { opacity: .5; cursor: not-allowed; }
.ds-button.is-primary { background: var(--ds-accent); color: var(--ds-on-accent); border-color: transparent; }
.ds-button.is-primary:hover:not(:disabled) { background: var(--ds-accent-hover); }
.ds-input { box-sizing: border-box; width: 100%; height: 2.25em; padding: 0 .75em; font: inherit; color: var(--ds-text); background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: var(--ds-radius-sm); box-shadow: none; }
.ds-input:focus { outline: none; border-color: var(--ds-accent); box-shadow: 0 0 0 3px var(--ds-ring); }
.ds-input::placeholder { color: var(--ds-muted); }
.ds-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--ds-border); border-radius: var(--ds-radius); overflow: hidden; background: var(--ds-surface); }
.ds-list-item { display: flex; align-items: center; justify-content: space-between; gap: var(--ds-gap); padding: .6em var(--ds-gap); color: var(--ds-text); }
.ds-list-item + .ds-list-item { border-top: 1px solid var(--ds-border); }
.ds-list-item.is-clickable { cursor: pointer; }
.ds-list-item.is-clickable:hover { background: var(--ds-hover); }
.ds-empty { display: flex; flex-direction: column; align-items: center; gap: var(--size-2-3, 6px); padding: calc(var(--ds-gap) * 2); text-align: center; color: var(--ds-muted); border: 1px dashed var(--ds-border); border-radius: var(--ds-radius); }
.ds-empty-title { font-weight: var(--font-semibold, 600); color: var(--ds-text); }
.app { padding: var(--size-4-3); color: var(--text-normal); }
.ds-button.is-icon { width: 2.25em; padding: 0; }
.ds-row.is-form { flex-wrap: nowrap; }
.ds-row.is-form .ds-button { flex: none; }</style><div class="app"><div class="ds-stack"><div class="ds-row is-between"><h1 class="ds-title">Board games</h1><button class="ds-button is-primary is-icon" id="add" aria-label="Add" title="Add"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button></div><div class="ds-row is-form" id="form" hidden><input class="ds-input" id="name" placeholder="Title"><button class="ds-button is-icon" id="save" aria-label="Save" title="Save"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></div><ul class="ds-list" id="list"><li class="ds-list-item"><span>Cascadia</span><span class="ds-muted">29 Dec</span></li><li class="ds-list-item"><span>Azul</span><span class="ds-muted">27 Dec</span></li><li class="ds-list-item"><span>Ticket to Ride: Europe</span><span class="ds-muted">12 Dec</span></li></ul></div></div>
<script>
var $ = function (i) { return document.getElementById(i); };
$('add').addEventListener('click', function () { $('form').hidden = !$('form').hidden; if (!$('form').hidden) $('name').focus(); });
function save() { var t = $('name').value.trim(); if (!t) return; var li = document.createElement('li'); li.className = 'ds-list-item'; var a = document.createElement('span'); a.textContent = t; var b = document.createElement('span'); b.className = 'ds-muted'; b.textContent = 'Today'; li.append(a, b); $('list').prepend(li); $('list').hidden = false; if ($('empty')) $('empty').hidden = true; $('name').value = ''; $('form').hidden = true; }
$('save').addEventListener('click', save);
$('name').addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); if (e.key === 'Escape') $('form').hidden = true; });
</script>
```

```mockup
title: The starter app, narrow, first open (press +)
width: 340
height: 220
<style>body {--ds-radius: var(--radius-m, 8px); --ds-radius-sm: var(--radius-s, 6px); --ds-surface: var(--background-primary); --ds-surface-2: var(--background-secondary); --ds-border: var(--background-modifier-border); --ds-hover: var(--background-modifier-hover); --ds-text: var(--text-normal); --ds-muted: var(--text-muted); --ds-accent: var(--interactive-accent); --ds-accent-hover: var(--interactive-accent-hover); --ds-on-accent: var(--text-on-accent); --ds-danger: var(--text-error, var(--color-red)); --ds-success: var(--text-success, var(--color-green)); --ds-ring: color-mix(in srgb, var(--ds-accent) 45%, transparent); --ds-shadow: 0 1px 2px color-mix(in srgb, black 12%, transparent), 0 4px 12px color-mix(in srgb, black 8%, transparent); --ds-gap: var(--size-4-3, 12px);--ds-gap: var(--size-4-2, 8px);}
.ds-stack { display: flex; flex-direction: column; gap: var(--ds-gap); }
.ds-row { display: flex; align-items: center; gap: var(--ds-gap); flex-wrap: wrap; }
.ds-row.is-between { justify-content: space-between; }
.ds-muted { color: var(--ds-muted); }
.ds-title { margin: 0; font-size: 1.25em; font-weight: var(--font-semibold, 600); letter-spacing: -0.01em; color: var(--ds-text); }
.ds-button { display: inline-flex; align-items: center; justify-content: center; gap: var(--size-2-3, 6px); height: 2.25em; padding: 0 1em; font: inherit; font-weight: var(--font-medium, 500); line-height: 1; color: var(--ds-text); background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: var(--ds-radius-sm); box-shadow: none; cursor: pointer; transition: background-color .12s, border-color .12s, box-shadow .12s; }
.ds-button:hover:not(:disabled) { background: var(--ds-hover); }
.ds-button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ds-ring); }
.ds-button:disabled { opacity: .5; cursor: not-allowed; }
.ds-button.is-primary { background: var(--ds-accent); color: var(--ds-on-accent); border-color: transparent; }
.ds-button.is-primary:hover:not(:disabled) { background: var(--ds-accent-hover); }
.ds-input { box-sizing: border-box; width: 100%; height: 2.25em; padding: 0 .75em; font: inherit; color: var(--ds-text); background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: var(--ds-radius-sm); box-shadow: none; }
.ds-input:focus { outline: none; border-color: var(--ds-accent); box-shadow: 0 0 0 3px var(--ds-ring); }
.ds-input::placeholder { color: var(--ds-muted); }
.ds-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--ds-border); border-radius: var(--ds-radius); overflow: hidden; background: var(--ds-surface); }
.ds-list-item { display: flex; align-items: center; justify-content: space-between; gap: var(--ds-gap); padding: .6em var(--ds-gap); color: var(--ds-text); }
.ds-list-item + .ds-list-item { border-top: 1px solid var(--ds-border); }
.ds-list-item.is-clickable { cursor: pointer; }
.ds-list-item.is-clickable:hover { background: var(--ds-hover); }
.ds-empty { display: flex; flex-direction: column; align-items: center; gap: var(--size-2-3, 6px); padding: calc(var(--ds-gap) * 2); text-align: center; color: var(--ds-muted); border: 1px dashed var(--ds-border); border-radius: var(--ds-radius); }
.ds-empty-title { font-weight: var(--font-semibold, 600); color: var(--ds-text); }
.app { padding: var(--size-4-3); color: var(--text-normal); }
.ds-button.is-icon { width: 2.25em; padding: 0; }
.ds-row.is-form { flex-wrap: nowrap; }
.ds-row.is-form .ds-button { flex: none; }</style><div class="app"><div class="ds-stack"><div class="ds-row is-between"><h1 class="ds-title">Board games</h1><button class="ds-button is-primary is-icon" id="add" aria-label="Add" title="Add"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button></div><div class="ds-row is-form" id="form" hidden><input class="ds-input" id="name" placeholder="Title"><button class="ds-button is-icon" id="save" aria-label="Save" title="Save"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></div><div class="ds-empty" id="empty"><span class="ds-empty-title">Nothing here yet</span>Press + to add the first one.</div><ul class="ds-list" id="list" hidden></ul></div></div>
<script>
var $ = function (i) { return document.getElementById(i); };
$('add').addEventListener('click', function () { $('form').hidden = !$('form').hidden; if (!$('form').hidden) $('name').focus(); });
function save() { var t = $('name').value.trim(); if (!t) return; var li = document.createElement('li'); li.className = 'ds-list-item'; var a = document.createElement('span'); a.textContent = t; var b = document.createElement('span'); b.className = 'ds-muted'; b.textContent = 'Today'; li.append(a, b); $('list').prepend(li); $('list').hidden = false; if ($('empty')) $('empty').hidden = true; $('name').value = ''; $('form').hidden = true; }
$('save').addEventListener('click', save);
$('name').addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); if (e.key === 'Escape') $('form').hidden = true; });
</script>
```

Try **+**: a line opens under the title. `Enter` saves it and `Esc` closes it.

## The rule

| The data is | It is kept in |
| --- | --- |
| Things the app lists, filters, counts or links (most apps) | The app's database |
| Text you write and read as a note, or notes that exist already | Notes |
| A few settings, or what was open last | The app's settings store |
| Already in Notion or another service you name | That service |
| Pictures and other files | Files in the project, with their path in the database |

- **An app can use two.** A journal keeps its entries as notes. A mood score for each day can be a property of the note.
- **Size:** built for you, or a few friends or family. Nothing for large scale unless you ask.
- **You name a database or host:** you get it. The agent asks only for what it can't work without, such as the key.
- **A database server on your Mac** only for a need the built-in one can't meet, such as search by meaning or map distances. The design note gives the reason.

## Decisions to lock

| | Decision | Instead of |
| --- | --- | --- |
| 1 | The rule above is one file, `storage.md`. The three skills and the apps guide link to it. | Four copies that drift apart |
| 2 | The wizard's answers are, in order: You add it in the app, Notes you already have, A web service. One line of detail each. | "Your notes" first |
| 3 | The agent never uses the words database, table, host or scale in a question unless you did first. | A storage question with a default |
| 4 | The storage sentence is a section of its own in the design note, and is listed in the approved decisions of the initiative. | A line you could miss |
| 5 | New Vite apps start with a database. `--data notes` gives today's notes starter. | Notes unless asked, which an agent that forgets the flag would get |
| 6 | Starter screen: the title and one icon button, **+**, at the top right; one line for each item, with its date at the right. When empty: "Nothing here yet. Press + to add the first one." | A dialog, or a button with words |
| 7 | Screens never hold SQL. It lives in `src/data/`, one file for each kind of record. | SQL in the screens |
| 8 | `npm run check:db` tests an app's tables and queries on SQLite and Postgres, so it can move to a host later. It adds a test package to the app's folder, not to the app. | Finding out when it moves |

The starter reuses `Stack`, `Row`, `Title`, `Button`, `Input`, `List`, `ListItem`, `EmptyState`, `Badge` and `Card` of the Modern design system. It lacks an icon button, so `Button` gets `size="icon"`. The wizard reuses `ui.card`, `ui.disclosure`, `ui.choiceList`, `ui.chip`, `ui.badge`, `ui.callout` and `ui.button`, and only its words change.

## Not doing

Changing existing apps, moving an app to a host, and use from other devices. `--template app`, `app-pages`, `app-docs` and `app-site` keep their starters; the skill says how to add a database to the first two.

## For the build

**Files**

| File | Change |
| --- | --- |
| `packages/helenite-cc/skills/helenite-apps/storage.md` (new) | The rule, the default size, the sentence to write, and when a server is needed |
| `skills/helenite-idea/SKILL.md` | The Information step and its JSON example (which also says "Vault app": make it "Project app"), the note's new section, the approved decision, and a data task |
| `skills/helenite-app-frameworks/SKILL.md`, `skills/helenite-apps/SKILL.md` | A link to `storage.md`; `--data`, `useData`, `src/data/` and `check:db`; the description no longer says apps are made from notes |
| `docs/dev/vault-apps.md` | Its "Keep notes for…" line becomes the link to the rule |
| `packages/create-helenite/bin.mjs`, `templates/app-vite/data/{db,notes}/` (new) | The `--data` layer, for Preact and vanilla, plain and Modern. Content templates take neither. `bin.mjs` is at 366 lines |
| `packages/create-helenite/scripts/check-db.mjs` (new) | Runs the migrations on `node:sqlite` and PGlite, then prepares every statement in `src/data/*.js` on both |
| `packages/plugin-studio/src/create/brief.js`, `commands.js`, `model.js` | The app brief follows the rule and asks nothing about storage; `--data notes` when the form names a notes folder |
| `docs/site/build/create.mdx`, `docs/site/start/changelog.mdx`, `packages/create-helenite/README.md` | The flag, and a **Build.** line |

**The database starter**

- `app.md` has `database: true` and no access to notes.
- `migrations/0001-start.sql` makes `items` with `id`, `title`, `created_at` and `updated_at`.
- `src/data/items.js` exports `sql` (every statement, as strings) and `list`, `add`, `rename` and `remove`, typed with JSDoc. It is plain JavaScript like the rest of the template, needs no new tool, and imports nothing from the screens, so `check:db` can load it.
- `src/helenite/db.jsx` has `useData(read)`, which gives `{ data, loading, error, refresh }` and reads again on `api.db.onChange`. Vanilla has `watchData`. It is a new file, so `core.js` and its copies in other packages stay as they are.

**Task order in an initiative.** One data task follows the scaffold and makes every table the design needs, with its functions in `src/data/`. Each screen that shows data waits for it and adds no migration, so two tasks never write the same migration number.

**Steps**

1. Write `storage.md` and link it. Change the three skills and the guide, and extend `packages/helenite-cc/test/plugin.test.mjs`: the links exist, the rule's table is in one file only, and the wizard example has none of the words in decision 3.
2. Add the `--data` layer, the starters and `check:db`. Extend `test/templates.test.mjs` to build both kinds.
3. Change the Create page's brief, then the docs and the changelog. Regenerate with `scripts/plugin-studio-docs.mjs`.
4. Run the check below.

**Other project.** Helenite's `plugins/core-build/test/app-vite.test.ts` expects the notes starter. This repository goes first. The build session then files a Helenite ticket: pass `--data notes` there and add a database case, in the same change that takes the new extras.

## How to check it

Give each idea to a fresh session that has only the changed skills. Stop it at the design note, then compare.

| Idea | Kept in | Questions about storage |
| --- | --- | --- |
| "I want to track my board games" | Database | 0 |
| "A journal I write in every evening" | Notes | 0 |
| "A dashboard of my project notes" (with such notes there) | Notes | 0 |
| "A chore list for my family" | Database, with the "on this Mac" line | 0 |
| "Track my plants, use Supabase" | Supabase | Only what it needs to connect |

Then build the board games app to the end in a hidden test copy of Helenite. Add a game, reload, and it is still there. Look at the starter in light and dark, at 680 and 340 px, empty and with a long title. Back and Forward have one screen to report. `check:db`, the design check, `check:size` and `plugin_logs` are clean.
