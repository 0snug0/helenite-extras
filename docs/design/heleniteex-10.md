# Agents can use the Browser tabs you already have open

An agent will be able to list your open Browser tabs, read one, and (after asking you) click, type and navigate in it. "Summarize the tab I have open" then just works. Please approve the design.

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

How often it asks:

- **A normal session:** once per tab per site. Allow covers that tab, on that site, until the session ends.
- **A Helenite agent** (such as the Queue worker): every time, as it already does for clicking and typing.

Tabs an agent opened itself behave as they do today.

### Risks

| Risk | Answer |
|---|---|
| Your tabs can hold private pages, signed in as you | Off unless you turned the vault switch on, and its description now says it covers your open tabs |
| Changing a page you are halfway through (a draft, a form) | The question above; no closing |
| Between the two tasks, your tab ids could already be clickable | The first task must refuse every changing call on your tabs. The refusal lives in the plugin (`agent.ts`), which only accepts a change when the bridge says you allowed it (`userOk`, which an agent cannot pass itself) |
| A page moves to another site while you are being asked | Same check as today: nothing is done, ask again |
| A background tab may read as empty | Covered by an end-to-end check on a tab that is not in front |

### How the work splits

Two tasks, one after the other, both in the same few files: reading first (safe on its own), then acting.

## 2. Design

### The setting says what it now covers (HELENITEEX-9, wording finished by HELENITEEX-11)

Settings → Browser → Automation. Only the description changes.

```mockup
title: Setting, normal width
width: 720
<div class="setting-item">
  <div class="setting-item-info">
    <div class="setting-item-name">Agents can use the browser</div>
    <div class="setting-item-description">Agent sessions in this vault can open pages and read the tabs you have open, signed in as you. They ask before changing a tab you opened. A Helenite agent also needs its own browser permission, and asks you before it clicks or types.</div>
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
    <div class="setting-item-description">Agent sessions in this vault can open pages and read the tabs you have open, signed in as you. They ask before changing a tab you opened. A Helenite agent also needs its own browser permission, and asks you before it clicks or types.</div>
  </div>
  <div class="setting-item-control"><div class="checkbox-container is-enabled"><input type="checkbox" checked></div></div>
</div>
```

After HELENITEEX-9 alone, the second sentence reads "They cannot change a tab you opened."

### The question before changing your tab (HELENITEEX-11)

This is the permission question Helenite already shows in a session, with new text. The mockups are an approximation of its frame; the build uses the existing widget.

```mockup
title: Question, normal width
width: 640
<div class="hel-card">
  <div class="hel-card-head"><div class="hel-card-title">Allow changes to your tab on github.com/o/r/pull/12?</div></div>
  <div class="hel-card-body">
    <p>You opened this tab. Allow lets this session click, type and navigate in it while it stays on github.com.</p>
    <pre><code>click  "Merge pull request"</code></pre>
    <div style="display:flex; gap: var(--size-4-2); flex-wrap: wrap">
      <button class="hel-button mod-cta">Allow</button>
      <button class="hel-button">Deny</button>
      <button class="hel-button">Deny and stop</button>
    </div>
  </div>
</div>
```

```mockup
title: Question, narrow
width: 340
<div class="hel-card">
  <div class="hel-card-head"><div class="hel-card-title" style="overflow-wrap:anywhere">Allow changes to your tab on github.com/o/r/pull/12?</div></div>
  <div class="hel-card-body">
    <p>You opened this tab. Allow lets this session click, type and navigate in it while it stays on github.com.</p>
    <pre style="white-space:pre-wrap"><code>click  "Merge pull request"</code></pre>
    <div style="display:flex; gap: var(--size-4-2); flex-wrap: wrap">
      <button class="hel-button mod-cta">Allow</button>
      <button class="hel-button">Deny</button>
      <button class="hel-button">Deny and stop</button>
    </div>
  </div>
</div>
```

For a Helenite agent the second sentence reads "Allow covers these steps only." For a navigation, the box shows `go to <address>`.

## 3. Tasks

| Order | Task | Needs first |
|---|---|---|
| 1 | HELENITEEX-9: list open Browser tabs and read a tab's content | nothing |
| 2 | HELENITEEX-11: act on open Browser tabs (click, type, navigate) | HELENITEEX-9 |

### Where both are built

In the Helenite app's repository, not this one. Its local checkout is far behind and has unsaved edits, so do not build in it: fetch, and work in a new worktree from `origin/main`. HELENITEEX-9 puts its work on a branch named `initiative/HELENITEEX-10` there; HELENITEEX-11 builds on that branch, and one pull request in the app carries both. Nothing in `helenite-extras` changes apart from this doc (the tools are not part of the `helenite` module, so no types to regenerate).

### HELENITEEX-9: list and read

Its approved design (list the tabs; read one for URL, title, text) stands. This doc fixes what it left open, and changes one thing: **the read is the existing `browser_read`, not a second new tool.**

- `browser_tabs` in `mcp-browser.ts`; `browser.tabs` in `agent-requests.ts`, `protocol.ts` and `agent.ts`.
- `agent-tabs.ts`: give any Browser tab an id on first listing, and remember who opened it.
- On a tab the user opened, allow `read`, `screenshot` and `show`; refuse `do`, `navigate` and `close`.
- Setting description (`settings.ts`) and `docs/browser.md`.
- **Check:** unit tests in `plugins/core-web-browser/test/web-browser.test.ts` (listing, stable ids, closed tab, switch off, refusals); `pnpm --dir apps/desktop e2e:web-browser` reading a hand-opened tab that is not in front; then ask an agent to "summarize the open tab" with no `browser_open`.

### HELENITEEX-11: act

- `mcp-browser.ts`: apply the rules table to the user's tabs, for normal and agent sessions (today only agent sessions get the question; both now need the means to ask).
- `agent.ts`: accept `do` and `navigate` on the user's tab only with `userOk`; `close` stays refused.
- Remember "allowed" per session, tab and site, in memory only.
- Update the setting description, the tool descriptions and `docs/browser.md` (it says "never one you opened").
- **Check:** tests in `packages/agent-bridge/test/mcp-browser.test.ts` and `mcp-browser-agent.test.ts` (asked once vs. every time, Deny does nothing, new site asks again, close refused); end-to-end click and type in a hand-opened tab.

## Not doing

- Closing your tabs, or moving and reordering them.
- Listing tabs from other vaults or from Chrome or Safari.
- A per-tab "hide from agents" control. The vault switch is the control.
