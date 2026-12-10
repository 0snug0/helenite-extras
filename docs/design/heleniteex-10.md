# Agents can use the Browser tabs you already have open

An agent will be able to list your open Browser tabs, read one, and (after asking you) click, type and navigate in it. "Summarize the tab I have open" then just works. And when Helenite asks, you can say yes for the whole session or for good, so you stop pressing Allow. Please approve the design.

## 1. Engineering review

### Today

Agents only reach pages they open themselves with `browser_open`. A tab you opened is invisible to them. The code is all in the **Helenite app** (`/Users/ericlugo/Personal/helenite`), not in `helenite-extras`.

| Piece | File (in the app) | What it does now |
|---|---|---|
| MCP tools | `packages/agent-bridge/src/mcp-browser.ts` | the `browser_*` tools; asks you before a Helenite agent clicks or types |
| The question | `packages/agent-bridge/src/mcp-browser-ok.ts` | puts the Allow / Deny question in the session |
| Agent calls | `plugins/core-web-browser/src/agent.ts` | handles each call; refuses all unless "Agents can use the browser" is on |
| Tab ids | `plugins/core-web-browser/src/agent-tabs.ts` | an id (`tab-…`) for each tab an agent opened, and no other |
| Routing | `apps/desktop/src/renderer/agent-requests.ts`, `packages/agent-bridge/src/protocol.ts` | passes `browser.*` calls to the plugin |

### Approach

**Give your tabs the same kind of id agent tabs have, and reuse the existing tools.** One new tool, `browser_tabs`, lists every Browser tab in the vault's windows. Each id it returns works as the `session` of `browser_read`, and later `browser_do` and `browser_navigate`.

The other option was a separate family (`tab_list`, `tab_read`, `tab_click`…). It would duplicate every tool and its safety checks, so we are not doing it.

`browser_tabs` takes no arguments and returns:

```json
[{ "session": "tab-lx3k-4", "url": "https://github.com/o/r/pull/12", "title": "Fix login by o", "active": true, "openedBy": "user" }]
```

- `active` marks the tab you are on (or were on last, if you are in the chat now), so "the open tab" has one answer.
- `openedBy` is `user` or `agent`. Hidden agent windows are not tabs and are not listed.
- An id lasts until the tab closes or Helenite restarts. Asking again returns the same id.
- `browser_read` returns what it does today: URL, title, text (first 20,000 characters) and elements. Password fields are skipped.
- A tab with no page loaded returns its URL and title with empty text and a `message` saying so, not a silent blank.

### What an agent may do in a tab you opened

| Call | Rule |
|---|---|
| `browser_tabs`, `browser_read`, `browser_screenshot`, `browser_show` | the "Agents can use the browser" switch (and the agent's browser permission) is enough; no question |
| `browser_do` that only waits, scrolls or extracts | same, no question |
| `browser_do` that clicks, types, selects or presses; `goto`; `browser_navigate` | Helenite asks you first |
| `browser_close` | always refused: an agent never closes your tab |

How often it asks is up to you (next section). Tabs an agent opened itself behave as they do today.

### Fewer Allow presses

You asked for this: "It is getting frustrating have to constantly press allow." Every question about an MCP tool shows two buttons, **Allow** and **Deny**, each with a small arrow for the other answers:

| Answer | What it covers |
|---|---|
| **Allow** | this one call |
| Allow's arrow: **Allow for this session** | the same thing again, until this session ends |
| Allow's arrow: **Always allow in this vault** | the same thing in every session of this vault, including Helenite agents, until you remove it |
| **Deny** (arrow: Deny and stop) | as today |

"The same thing" means:

- **An MCP tool:** that tool, from that server. Allowing one tool does not allow the others.
- **Clicking and typing in the browser:** that site. Allowing github.com says nothing about your bank.
- **A saved browser action:** that action.

When Helenite's browser question is about to be asked, you are not also asked about the tool: one press, not two.

Your "always" choices are kept in the app's own data, not in the vault, so an agent cannot add one. You can see and remove them in Settings → Agents. Today the answer is Claude's own "Always allow …" rule where it offers one, and the browser question has no such answer at all; for MCP tools these two replace it. Commands and file edits are unchanged.

| Piece | File (in the app) |
|---|---|
| The question for a tool | `packages/agent-bridge/src/hooks.ts` |
| The answers and buttons | `plugins/core-ask-widgets/src/form.ts`, `card.ts` |
| The browser question | `packages/agent-bridge/src/mcp-browser-ok.ts` |
| The list in Settings | `plugins/core-agents/src/settings-tab.ts` |

### Risks

| Risk | Answer |
|---|---|
| Your tabs can hold private pages, signed in as you | Off unless you turned the vault switch on, and its description now says it covers your open tabs |
| Changing a page you are halfway through (a draft, a form) | Helenite asks first; no closing |
| "Always allow" lets an unattended agent act on a signed-in site without asking | You choose it per tool or per site, it is listed in Settings, and one click removes it |
| Between the two tasks, your tab ids could already be clickable | The first task must refuse every changing call on your tabs. The refusal lives in the plugin (`agent.ts`), which only accepts a change when the bridge says you allowed it (`userOk`, which an agent cannot pass itself) |
| A page moves to another site while you are being asked | Same check as today: nothing is done, ask again |
| A background tab may read as empty | Covered by an end-to-end check on a tab that is not in front |

### How the work splits

Three tasks: reading first (safe on its own), then the new Allow answers, then acting, which uses them.

## 2. Design

### The setting says what it now covers (HELENITEEX-9, wording finished by HELENITEEX-11)

Settings → Browser → Automation. Only the description changes.

```mockup
title: Setting, normal width
width: 720
<div class="setting-item">
  <div class="setting-item-info">
    <div class="setting-item-name">Agents can use the browser</div>
    <div class="setting-item-description">Agent sessions in this vault can open pages and read the tabs you have open, signed in as you. They ask before changing a tab you opened. A Helenite agent also needs its own browser permission.</div>
  </div>
  <div class="setting-item-control"><div class="checkbox-container is-enabled"><input type="checkbox" checked></div></div>
</div>
```

```mockup
title: Setting, narrow
width: 340
<div class="setting-item">
  <div class="setting-item-info">
    <div class="setting-item-name">Agents can use the browser</div>
    <div class="setting-item-description">Agent sessions in this vault can open pages and read the tabs you have open, signed in as you. They ask before changing a tab you opened. A Helenite agent also needs its own browser permission.</div>
  </div>
  <div class="setting-item-control"><div class="checkbox-container is-enabled"><input type="checkbox" checked></div></div>
</div>
```

After HELENITEEX-9 alone, the second sentence reads "They cannot change a tab you opened."

### The question: two buttons (HELENITEEX-13; your-tab wording by HELENITEEX-11)

Today the question is a list of answers plus Submit. It becomes **Allow** and **Deny**, and one press answers. The other choices sit behind each button's arrow, using the design system's split button (`ui.splitButton`). A question about any other MCP tool looks the same, titled "Allow <tool>?".

```mockup
title: Normal width, with the arrow next to Allow open (click it to close)
width: 640
height: 330
<div class="hel-card">
  <div class="hel-card-head"><div class="hel-card-title">Allow changes to your tab on github.com/o/r/pull/12?</div></div>
  <div class="hel-card-body">
    <p>You opened this tab. "For this session" and "Always" cover clicking, typing and navigating on github.com.</p>
    <pre><code>click  "Merge pull request"</code></pre>
    <div style="display:flex; gap: var(--size-4-2); align-items: flex-start">
      <div style="position:relative">
        <span class="hel-split"><button class="hel-button mod-cta">Allow</button><button id="a" class="hel-button hel-split-more is-primary mod-cta" aria-label="More ways to allow"><svg class="svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></span>
        <div id="am" class="menu" style="position:absolute; top:100%; left:0; white-space:nowrap">
          <div class="menu-item"><div class="menu-item-title">Allow for this session</div></div>
          <div class="menu-item"><div class="menu-item-title">Always allow in this vault</div></div>
        </div>
      </div>
      <div style="position:relative">
        <span class="hel-split"><button class="hel-button">Deny</button><button id="d" class="hel-button hel-split-more" aria-label="More ways to deny"><svg class="svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></span>
        <div id="dm" class="menu" style="position:absolute; top:100%; left:0; white-space:nowrap" hidden>
          <div class="menu-item"><div class="menu-item-title">Deny and stop</div></div>
        </div>
      </div>
    </div>
  </div>
</div>
<script>
  a.onclick = () => { am.hidden = !am.hidden; dm.hidden = true; };
  d.onclick = () => { dm.hidden = !dm.hidden; am.hidden = true; };
</script>
```

```mockup
title: Narrow (click an arrow)
width: 340
height: 420
<div class="hel-card">
  <div class="hel-card-head"><div class="hel-card-title" style="overflow-wrap:anywhere">Allow changes to your tab on github.com/o/r/pull/12?</div></div>
  <div class="hel-card-body">
    <p>You opened this tab. "For this session" and "Always" cover clicking, typing and navigating on github.com.</p>
    <pre style="white-space:pre-wrap"><code>click  "Merge pull request"</code></pre>
    <div style="display:flex; gap: var(--size-4-2); align-items: flex-start">
      <div style="position:relative">
        <span class="hel-split"><button class="hel-button mod-cta">Allow</button><button id="a" class="hel-button hel-split-more is-primary mod-cta" aria-label="More ways to allow"><svg class="svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></span>
        <div id="am" class="menu" style="position:absolute; top:100%; left:0; white-space:nowrap" hidden>
          <div class="menu-item"><div class="menu-item-title">Allow for this session</div></div>
          <div class="menu-item"><div class="menu-item-title">Always allow in this vault</div></div>
        </div>
      </div>
      <div style="position:relative">
        <span class="hel-split"><button class="hel-button">Deny</button><button id="d" class="hel-button hel-split-more" aria-label="More ways to deny"><svg class="svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></span>
        <div id="dm" class="menu" style="position:absolute; top:100%; left:0; white-space:nowrap" hidden>
          <div class="menu-item"><div class="menu-item-title">Deny and stop</div></div>
        </div>
      </div>
    </div>
  </div>
</div>
<script>
  a.onclick = () => { am.hidden = !am.hidden; dm.hidden = true; };
  d.onclick = () => { dm.hidden = !dm.hidden; am.hidden = true; };
</script>
```

Enter allows once. Escape dismisses, as today. The optional message to Claude stays, above the buttons, and is sent on Deny.

### Taking an "always" back (HELENITEEX-13)

Settings → Agents, a new section.

```mockup
title: Always allowed, normal width
width: 720
<div class="setting-item setting-item-heading"><div class="setting-item-info"><div class="setting-item-name">Always allowed</div><div class="setting-item-description">Agents in this vault do these without asking.</div></div></div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">Click and type on github.com</div><div class="setting-item-description">Browser</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">browser_open</div><div class="setting-item-description">MCP tool from helenite</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">search_threads</div><div class="setting-item-description">MCP tool from claude.ai Gmail</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
```

```mockup
title: Always allowed, narrow
width: 340
<div class="setting-item setting-item-heading"><div class="setting-item-info"><div class="setting-item-name">Always allowed</div><div class="setting-item-description">Agents in this vault do these without asking.</div></div></div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">Click and type on github.com</div><div class="setting-item-description">Browser</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">browser_open</div><div class="setting-item-description">MCP tool from helenite</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
<div class="setting-item">
  <div class="setting-item-info"><div class="setting-item-name" style="overflow-wrap:anywhere">search_threads</div><div class="setting-item-description">MCP tool from claude.ai Gmail</div></div>
  <div class="setting-item-control"><button class="hel-button">Remove</button></div>
</div>
```

With nothing in it: "Nothing yet. Choose Always allow in this vault on a question to add it here."

## 3. Tasks

| Order | Task | Needs first |
|---|---|---|
| 1 | HELENITEEX-9: list open Browser tabs and read a tab's content | nothing |
| 2 | HELENITEEX-13: Allow for this session, and Always allow in this vault | HELENITEEX-9 (shares its working copy) |
| 3 | HELENITEEX-11: act on open Browser tabs (click, type, navigate) | HELENITEEX-9, HELENITEEX-13 |

### Where they are built

In the Helenite app's repository, not this one. Its local checkout is far behind and has unsaved edits, so do not build in it: fetch, and work in a new worktree from `origin/main`. HELENITEEX-9 puts its work on a branch named `initiative/HELENITEEX-10` there; the other two build on that branch, and one pull request in the app carries all three. Nothing in `helenite-extras` changes apart from this doc (the tools are not part of the `helenite` module, so no types to regenerate).

### HELENITEEX-9: list and read

Its approved design (list the tabs; read one for URL, title, text) stands. This doc fixes what it left open, and changes one thing: **the read is the existing `browser_read`, not a second new tool.**

- `browser_tabs` in `mcp-browser.ts`; `browser.tabs` in `agent-requests.ts`, `protocol.ts` and `agent.ts`.
- `agent-tabs.ts`: give any Browser tab an id on first listing, and remember who opened it.
- On a tab the user opened, allow `read`, `screenshot` and `show`; refuse `do`, `navigate` and `close`.
- Setting description (`settings.ts`) and `docs/browser.md`.
- **Check:** unit tests in `plugins/core-web-browser/test/web-browser.test.ts` (listing, stable ids, closed tab, switch off, refusals); `pnpm --dir apps/desktop e2e:web-browser` reading a hand-opened tab that is not in front; then ask an agent to "summarize the open tab" with no `browser_open`.

### HELENITEEX-13: fewer Allow presses

- A store of allowed things in the bridge: session ones in memory, vault ones in app data.
- The question's buttons become two `ui.splitButton`s in `card.ts` (no option list, Submit or Dismiss button for permission questions).
- The two new answers in `form.ts`, used by `hooks.ts` (MCP tools) and `mcp-browser-ok.ts` (browser), which skip the question when already allowed.
- The "Always allowed" list in Settings → Agents.
- **Check:** tests that a session answer does not reach another session, a vault answer reaches new sessions in that vault only, Remove makes it ask again, one site does not cover another; then answer Always once in the app and see a new session not ask.

### HELENITEEX-11: act

- `mcp-browser.ts`: apply the rules table to the user's tabs, for normal and agent sessions (today only agent sessions get the question; both now need the means to ask).
- `agent.ts`: accept `do` and `navigate` on the user's tab only with `userOk`; `close` stays refused.
- Ask with HELENITEEX-13's question and answers; no memory of its own.
- Update the setting description, the tool descriptions and `docs/browser.md` (it says "never one you opened").
- **Check:** tests in `packages/agent-bridge/test/mcp-browser.test.ts` and `mcp-browser-agent.test.ts` (Allow asks again next time, Deny does nothing, new site asks again, close refused); end-to-end click and type in a hand-opened tab.

## Not doing

- Closing your tabs, or moving and reordering them.
- Listing tabs from other vaults or from Chrome or Safari.
- A per-tab "hide from agents" control. The vault switch is the control.
- The new answers for commands and file edits, or an "allow everything" switch.
