# Private Mail

A private email address in Helenite. Design: [Private Mail](../../../Designs/Private%20Mail.md). Spec: [HELENITEEX-223](../../../docs/design/HELENITEEX-223.md). Being built: the screens are placeholders.

- **View** `private-mail`, state `{ screen, id? }` (`src/route.ts`). Move with `go(route)`, never by redrawing from a handler.
- **Screens** are drawn by `src/ui/{inbox,message,compose,settings}`.
- **Parts** each have a `setup(plugin)` that `main.ts` calls: fill your own folder.
- **Slots** (`src/slots.ts`): `plugin.slots.message.add({ id, order: MESSAGE_ORDER.thread, draw })` for the message screen, `plugin.slots.newsletters` under the Newsletters bundle.

## Check it in a test copy

A test copy does not turn a new plugin on. Copy `dist/` to `.helenite/plugins/private-mail` in your worktree (remove it afterwards), pass that folder to `scratch_open`, then in Settings → Plugins switch on Private Mail and press Allow.
