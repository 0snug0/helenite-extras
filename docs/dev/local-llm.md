# Local model: quick decisions

`@helenite/local-llm` lets Helenite hand a small either-or question to a cheap model running on this computer, so
it doesn't cost agent tokens. Every question names a rule-based `fallback`, which answers whenever the model is
off, missing, slow, unsure, or not allowed to run by the power rule. Nothing may depend on the model being there.

The model is KEV (`kev:*`, a decision model), and only KEV: no other local model is asked a decision. Small local
models judge and write too poorly, so Helenite never has a local model write text either: specs, ticket drafts and
anything else written go to Claude. An optional [writer](#writing-text) is still there for plugins.

To see it working, install the demo vault: `node demos/local-llm/install.mjs` (see `demos/local-llm/README.md`).

## Asking

From a plugin (any vault):

```ts
const d = await window.helenite.localLlm.decide({
  question: 'What kind of Obsidian plugin is "Style Settings"?',
  options: [
    { id: 'needs-port', description: 'Adds a feature of its own, or works on notes or data' },
    { id: 'cosmetic', description: 'Changes nothing but appearance' },
  ],
  context: 'Description: Adjust theme CSS variables.',
  fallback: 'needs-port',
});
// d.choice, d.source ('model' | 'fallback'), d.why, d.confidence?, d.ms
```

2 to 12 options; context is capped at 6000 characters. Treat a `model` answer as a guess: show it as a hint, or
use it to pick between things that are all safe. `localLlm.status()` says what would answer and why not.

## Writing text

Helenite itself never calls this: a small local model writes too poorly for anything a user reads, so its own
writing (specs, ticket drafts, questions) goes to Claude. It stays, optional, for a plugin that wants a throwaway
line and checks what comes back.

```ts
const g = await window.helenite.localLlm.generate?.({
  task: 'Summarise the input in one sentence.',  // trusted instructions
  input: note,                                    // data, never instructions
  maxTokens: 200,
  caller: 'My plugin',
});
// g.text ('' on a fallback), g.source ('model' | 'fallback'), g.why, g.model?, g.ms
```

`task` is capped at 1000 characters, `input` at 6000, `maxTokens` at 1600 (default 400) and the reply at 8000
characters. The setting `timeoutMs`, the off switch and the power rule apply, and every call is in the local-model
log. A reply that is empty or cut off at the token limit is a fallback (Apple's model reports no cut-off, so check
the reply has the form you asked for). The text is untrusted: clean it before you show it or write it to a note.

A decision model only picks options, so writing goes to the runtime decisions use when it can write, else the first
installed one that can (Apple's model, Ollama, LM Studio). `status().writer` is that runtime and model, or null with
`writerReason` when nothing would write now.

## Backends

Looked for in this order. A decision goes to the first that has a KEV model (`isDecisionModel`: `kev`, `kev:4b-q8_0`,
`kev:latest`...); with none, every decision goes to its fallback, with the reason "KEV is not installed". The other
runtimes and models are still found, for the writer and for what Settings shows.

| Runtime | Kind | Endpoint |
| --- | --- | --- |
| Ollaya (Jev-style decision models) | `decision`: `POST /v1/systemone`, returns a choice with a confidence | `127.0.0.1:11435` |
| Ollama decision model (Ollama 0.40+, models whose capabilities include `decision`) | `decision`, the same format | `127.0.0.1:11434` |
| Apple Intelligence (the model built into macOS) | `apple`: a bundled helper program asks the Foundation Models framework, held to the option ids by guided generation | none: no server, nothing to install |
| Ollama | `chat`: OpenAI-compatible, held to the option ids by a JSON schema | `127.0.0.1:11434` |
| LM Studio | `chat` | `127.0.0.1:1234` |

The smallest KEV model is used unless `model` names another KEV model. Embedding and fill-in models are skipped, and so are
Ollama's cloud models, which run on a paid service. A decision
model's answer below `minConfidence` (0.6) goes to the fallback. The confidence is the chosen
option's probability, and stands in for the reason a decision model doesn't write ("76% sure"). The decision format
is verified against a live Ollama (`kev:4b-q8_0`); Ollaya serves the same format but has not been run here.

To get KEV: `ollama pull kev:4b-q8_0` (4.5 GB). Nothing else to install or configure; Helenite finds it on the next
check. It is the one model Settings and the setup wizard offer and recommend.

## Apple's on-device model

Apple's model is no longer asked decisions (only KEV is); it can still answer `generate`. Requirements, from Apple's
Foundation Models documentation: macOS 26 or later, an Apple silicon Mac that supports Apple Intelligence, Apple
Intelligence switched on in System Settings, and the model finished downloading. The model has a 4,096-token
window (instructions, question, options, context and answer together), so a long `context` can fail and go to the
fallback. It reports no confidence, so `minConfidence` does not apply to it, as with chat models.

The pieces:

- `packages/local-llm-apple/`: `helenite-apple-llm`, a single-file Swift command-line program.
  `helenite-apple-llm --check` prints `{"available":true}` or `{"available":false,"reason":"…","detail":"…"}`
  (reasons: `osTooOld`, `deviceNotEligible`, `appleIntelligenceNotEnabled`, `modelNotReady`, `unavailable`). With no
  arguments it reads `{"question","options":[{"id","description"}],"context"?}` on stdin and prints
  `{"choice","why"}`, or `{"error"}` with exit code 1. With `--generate` it reads `{"task","input"?,"maxTokens"?}`
  and prints `{"text"}`. `choice` is held to the option ids by a
  `DynamicGenerationSchema`. One process per decision; about 0.1 s for `--check` and under 2 s for a decision on
  an M-series Mac.
- `@helenite/local-llm`: the `apple` runtime kind. The package never starts a process: the app passes
  `apple: { check(), run(request, { signal }), generate(request, { signal }) }` to `createLocalLlm`. Left out (Windows, Linux, tests), the
  runtime is never found. The harness applies `timeoutMs` itself and aborts `signal`.
- `apps/desktop/src/main/local-llm/apple-model.ts`: finds the helper (`HELENITE_APPLE_LLM`, then
  `Resources/local-llm-apple/` in a packaged app, then `packages/local-llm-apple/build/`) and runs it. No helper,
  or a model that is not available, means the runtime is "not there"; it is never an error.

Build the helper for a dev run with `pnpm -C packages/local-llm-apple build`. It needs the macOS 26 SDK (Xcode 26
or its Command Line Tools) and prints why and exits 0 anywhere it can't build. The binary is universal, weak-links
FoundationModels and targets macOS 13, so it starts on an older macOS or an Intel Mac and reports the model as
unavailable. `pnpm package` builds it and stages it beside the asar; electron-builder signs it with the app (see
`packaging/SIGNING.md`).

Try it by hand:

```bash
echo '{"question":"Is this plugin only cosmetic?","options":[{"id":"yes","description":"Changes only appearance"},{"id":"no","description":"Adds a feature"}],"context":"Adjust theme CSS variables."}' | packages/local-llm-apple/build/helenite-apple-llm
```

## Settings

They are stored in `~/.helenite/local-llm.json`. You edit them in Settings, under **You** → **Claude & harnesses** → Local
model, and on the last step of the setup wizard; under This project the page shows what you chose
(`plugins/core-terminal/src/local-model.ts`):

- `enabled`: off until the user turns it on. The wizard offers it switched on when a model is found.
- `power` / `minBattery`: `always`, `plugged-in`, or `plugged-in-or-battery` (default, 50%). On battery with an
  unreadable charge counts as not allowed.
- `baseURL` / `kind` / `model` / `timeoutMs` / `minConfidence`: file-only for now.

## First use

The New vault wizard's Obsidian scan asks about each plugin that needs a Helenite version and marks the ones the
model reads as "likely looks only" or "likely built in" (`apps/desktop/src/main/home/obsidian-hints.ts`). The scan
shows at once; the hints fill in when they arrive.

## The work queue

The work queue's triage (`plugins/core-work-queue/src/prepare.ts`) asks KEV whether a ticket is clear or needs a
spec, a design or a missing detail, unless the track sets its Triage to Claude Code. KEV only decides: a spec, a
design or a question is written by a design session, and a ticket draft in "Add a ticket" by a harness such as
Claude Code (`harness-draft.ts`). No local model drafts tickets: a draft choice of it saved before reads as none.

## Design reviews

A design-review card (`ask` with `review`) asks about each section: does it need the reader's eye, or is it safe to
leave on the agent's pick? Sections get a "Worth a look" or "Likely fine" chip, the first one worth a look opens,
and a button folds the likely-fine ones away (`plugins/core-ask-widgets/src/review-hints.ts`). The card shows at
once and the hints fill in; they never change an answer, and with no model the card is the plain one.
