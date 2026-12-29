# Next steps

One list of what finished work queue tickets left for you to do, ticked off as you go. Open it from the rail or with the command **Next steps: Show**. It works in a tab or a side panel.

- **To do** lists the steps newest day first, each written out with its ticket under it. The arrow opens the ticket.
- A step that says to install, add or turn on a plugin from the Community Hub, by its name, gets an **Install** button once the plugin is published. It opens Community plugins on that plugin; you install it there as usual.
- Before the plugin is published, a step that waits for a release says **Not released yet**. A plugin that is installed and off says to turn it on in Settings.
- A step ticks itself when its plugin is on and was installed after the ticket closed. Untick it and it stays in To do.
- Tick a step and it moves to **Ticked off**. Untick it there to bring it back.
- The first time, it goes back 14 days. After that a step stays until you tick it.
- Tickets that end with "Nothing for you to do" never show. A ticket that is reopened and closed again shows its new step.

While a step still to do says install, add or turn on, it reads the Community Hub's list of published plugins, at most once an hour. Nothing from your tickets is sent.

It needs Helenite's **Work queue** plugin, and says so when it is off. It only reads tickets; your ticks are kept in the plugin's own data.

## Development

`src/steps.ts` picks the steps, `src/data.ts` keeps the ticks, `src/match.ts` finds the plugin a step names and `src/offers.ts` decides what that step gets; all are pure and tested. `src/queue.ts` reads the Work queue plugin, `src/published.ts` the Hub's index, `src/installed.ts` what is installed, and `src/view.ts` draws.
