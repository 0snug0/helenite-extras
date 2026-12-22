# Helenite Site copy: your agent inside your workflow (HELENITEEX-70)

New wording for the site's Home and Features pages. All of it is approved, with hero A.

## Don't you think?

Mostly yes. "From your notes" describes where an app's data can come from, not why anyone would want Helenite. The stronger point is the one you named: the agent joins the work you are already doing. An idea becomes a ticket, a chat starts with the context of your app, and the result comes back to the same place.

Two cautions:

- **"Harness" is our word.** People who use Claude Code every day may know it, many visitors won't. Wherever it appears, "coding agent" or Claude Code should be close by to explain it.
- **Don't drop notes and apps.** They are where the work lives, so the agent has something to be inside of. They move from the headline to the sections.

## Hero

Approved: A. B and C are kept here as the directions not taken.

**A. Your point, said directly.** It is the closest to what you wrote on the ticket. The line under the title explains "harness" by naming Claude Code and Codex.

```mockup
title: A. With, not around
width: 900
height: 230
<section class="hel-hero">
  <h1 class="hel-hero-title">Work with your harness, not around it</h1>
  <p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p>
  <div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div>
</section>
```

**B. The place.** The calmest of the three, and it needs no special words, but it is less distinctive.

```mockup
title: B. One workspace
width: 900
height: 230
<section class="hel-hero">
  <h1 class="hel-hero-title">One workspace for you and your coding agents</h1>
  <p class="hel-hero-lead">Your notes, tickets and apps sit beside Claude Code, Codex and other agents, so every session starts with the context it needs.</p>
  <div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div>
</section>
```

**C. The outcome.** It says what you get, but it leans on tickets and says less about chat.

```mockup
title: C. Idea to shipped
width: 900
height: 230
<section class="hel-hero">
  <h1 class="hel-hero-title">From idea to shipped, in one workspace</h1>
  <p class="hel-hero-lead">Write the idea down, let Claude Code, Codex or another coding agent build it, and review the result where you started.</p>
  <div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div>
</section>
```

The page description, which search results show, becomes "Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build, on your Mac."

## After HELENITE-663

HELENITE-663 rebuilt the site's sections on `main` while this was being approved. Its structure stays. From this doc, the site takes hero A, the page description, the ticket line (now under **Plan the work**), the dashboards line (now **Apps for yourself**) and the last call to action. The other rows below had no matching section any more, or their old wording was already gone.

## Sections on Home and Features

Section titles stay the same. On Home, **Plan and ship** moves first, because it shows the new headline best, then **Build apps**, then **Write**.

| Where | Now | Proposed |
|---|---|---|
| Home, Plan and ship | Tickets that agents pick up, with a log you can read and a design you approve first. | Write an idea down as a ticket. An agent picks it up, asks when it needs you, and keeps a log you can read. |
| Home, Build apps | Small sandboxed apps made from your own notes, built by chat. | Describe a small app in a chat, open it in a tab, and keep improving it with an agent that knows its context. |
| Home, Write | Plain markdown files you own, in an editor where Obsidian plugins and themes keep working. | No change |
| Home, Solo builder | Build an app by chat, then publish it for the people you invite. | File ideas as tickets while you use your app, and let agents build them. |
| Home, Writer | A vault of plain files, with an agent beside it. | Select a passage and start a chat about it, beside the draft. |
| Home, Home lab | Dashboards over your own notes, on your own Mac. | Dashboards for the services you run, built by chat. |
| Home, last call to action | Build your first app this afternoon | Turn your next idea into a ticket |
| Features, description | What Helenite does: write, run agents, plan and ship, and build apps from your notes. | What Helenite does: write, run agents, plan and ship, and build apps. |
| Features, Agents | Chat over Claude Code with its note beside it. | Chats that start with the context of your work, each with its note beside it. |
| Features, Build apps | Sandboxed apps from your notes. | Small sandboxed apps, built by chat. |
| Features, first app card | **Apps from your notes**: Small apps that run in a sandbox and read your notes. | **Vault apps**: Small apps that run in a sandbox and ask before they read your notes. |

Each claim matches the current docs:

- Chats and tickets that start with context: `agents/session-notes` and `agents/ide`.
- Agents that pick up tickets, ask and log: `ship/queue`.
- Codex and the other harnesses: `agents/harness`.
- Apps that ask for permission: `build/apps`.
- Dashboards for services: `build/connectors`.

## Related copy

These change too, so the docs and demos agree with the site:

| Where | Now | Proposed |
|---|---|---|
| Docs, What Helenite is | an agent builds an app from your notes, and the app opens in a tab | you describe an app, an agent builds it, and it opens in a tab |
| Docs, Build overview | small apps made from your notes | small apps an agent builds with you |
| Build demo, caption | It is built from your notes | An agent writes the app |
| Agent demo (in the hero), message | Building a list view from your notes. | Building the list view. |

## Not doing

- No layout, demo or navigation changes beyond the order of the three Home sections.
- "Made from your notes" stays where it is literally true and helps you choose: Plugin Studio's app type, the build docs' tables and the agent skills.
