# Helenite Site copy: your agent inside your workflow (HELENITEEX-70)

New wording for the site's Home and Features pages. Please approve the hero, the sections and the related copy. Nothing on the site has changed yet.

## Don't you think?

Mostly yes. "From your notes" describes where an app's data can come from, not why anyone would want Helenite. What other tools don't do is the part you named: you right-click almost anything, and the agent starts with that context, as a chat or as a ticket.

Two cautions:

- **"Harness" is our word.** People who use Claude Code every day may know it, many visitors won't. I would put "coding agent" in the title and "harness" in the line under it, next to Claude Code, so the sentence explains it.
- **Don't drop notes and apps.** They are where the work lives, so the agent has something to be inside of. They move from the headline to the sections.

I also left "rather than working around a harness" off the page. It argues with a problem the visitor may not know they have.

## Hero

Recommended:

```mockup
title: Recommended: "coding agent" in the title
width: 900
height: 230
<section class="hel-hero">
  <h1 class="hel-hero-title">Your coding agent, inside your workflow</h1>
  <p class="hel-hero-lead">Right-click what you are looking at to start a chat or file a ticket about it. Helenite hands the context to your harness: Claude Code, Codex and others.</p>
  <div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div>
</section>
```

The alternative is closer to your words, with the same line under it:

```mockup
title: Alternative: "harness" in the title
width: 900
height: 230
<section class="hel-hero">
  <h1 class="hel-hero-title">Your harness, inside your workflow</h1>
  <p class="hel-hero-lead">Right-click what you are looking at to start a chat or file a ticket about it. Helenite hands the context to your harness: Claude Code, Codex and others.</p>
  <div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div>
</section>
```

The page description, which search results show, becomes: "Helenite puts your coding agent inside your workflow: chats and tickets that start from what you are looking at, on your Mac."

## Sections on Home and Features

Section titles stay the same. On Home, **Plan and ship** moves first, because it shows the new headline best, then **Build apps**, then **Write**.

| Where | Now | Proposed |
|---|---|---|
| Home, Plan and ship | Tickets that agents pick up, with a log you can read and a design you approve first. | Write an idea down as a ticket. An agent picks it up, asks when it needs you, and keeps a log you can read. |
| Home, Build apps | Small sandboxed apps made from your own notes, built by chat. | Describe a small app in a chat and open it in a tab. To change it, right-click it and say what is wrong. |
| Home, Write | Plain markdown files you own, in an editor where Obsidian plugins and themes keep working. | No change |
| Home, Solo builder | Build an app by chat, then publish it for the people you invite. | File ideas as tickets while you use your app, and let agents build them. |
| Home, Writer | A vault of plain files, with an agent beside it. | Select a passage and start a chat about it, beside the draft. |
| Home, Home lab | Dashboards over your own notes, on your own Mac. | Dashboards for the services you run, built by chat. |
| Home, last call to action | Build your first app this afternoon | Turn your next idea into a ticket |
| Features, description | What Helenite does: write, run agents, plan and ship, and build apps from your notes. | What Helenite does: write, run agents, plan and ship, and build apps. |
| Features, Agents | Chat over Claude Code with its note beside it. | Start a chat from what you are looking at, with its note beside it. |
| Features, Build apps | Sandboxed apps from your notes. | Small sandboxed apps, built by chat. |
| Features, first app card | **Apps from your notes**: Small apps that run in a sandbox and read your notes. | **Vault apps**: Small apps that run in a sandbox and ask before they read your notes. |

Each claim matches the current docs:

- Right-click for a chat or a ticket: `agents/session-notes`.
- Agents that pick up tickets, ask and log: `ship/queue`.
- Codex and the other harnesses: `agents/harness`.
- Apps that ask for permission: `build/apps`.
- Dashboards for services: `build/connectors`.

## Related copy

I recommend changing these too, so the docs and demos agree with the site:

| Where | Now | Proposed |
|---|---|---|
| Docs, What Helenite is | an agent builds an app from your notes, and the app opens in a tab | you describe an app, an agent builds it, and it opens in a tab |
| Docs, Build overview | small apps made from your notes | small apps an agent builds with you |
| Build demo, caption | It is built from your notes | An agent writes the app |
| Agent demo (in the hero), message | Building a list view from your notes. | Building the list view. |

## Not doing

- No layout, demo or navigation changes beyond the order of the three Home sections.
- "Made from your notes" stays where it is literally true and helps you choose: Plugin Studio's app type, the build docs' tables and the agent skills.
