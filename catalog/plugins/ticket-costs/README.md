# Ticket costs

What each work queue ticket cost, which model it ran on, and what a typical ticket costs on each model. Open it with the command **Ticket costs: Show**. It works in a tab or a side panel.

- **Tickets** lists the most expensive first. Click one to open it.
- **Models** groups the tickets by the model their own sessions spent most on. **Typical** is the middle ticket (the median).
- **Period** picks the tickets last worked on in that time, each with its whole cost.
- A ticket with no known cost shows a dash: one worked by Codex, or on a model Usage has no price for.

It needs Helenite's **Work queue** and **Usage** plugins, and says so when one is off. A ticket's sessions, design included, are matched to the calls in Usage's ledger. A session that did several tickets is split by when each one started. Costs are at API list prices, not what your plan charges.

## Development

`src/costs.ts` is the matching and `src/summary.ts` the figures; both are pure and tested. `src/source.ts` reads the two plugins, `src/view.ts` draws.
