# Next steps

One list of what finished work queue tickets left for you to do, ticked off as you go. Open it from the rail or with the command **Next steps: Show**. It works in a tab or a side panel.

- **To do** lists the steps newest day first, each written out with its ticket under it. The arrow opens the ticket.
- Tick a step and it moves to **Ticked off**. Untick it there to bring it back.
- The first time, it goes back 14 days. After that a step stays until you tick it.
- Tickets that end with "Nothing for you to do" never show. A ticket that is reopened and closed again shows its new step.

It needs Helenite's **Work queue** plugin, and says so when it is off. It only reads tickets; your ticks are kept in the plugin's own data.

## Development

`src/steps.ts` picks the steps and `src/data.ts` keeps the ticks; both are pure and tested. `src/queue.ts` reads the Work queue plugin, `src/view.ts` draws.
