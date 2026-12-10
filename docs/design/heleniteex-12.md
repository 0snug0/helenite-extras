# Browser right-click menu

Right-clicking a web page in the Browser will offer **Open a session** and **Create a ticket**. Please approve the look and the decisions below.

## Why

Right-clicking a page does nothing today. Right-clicking the tab's header already has similar actions, but they only know the tab's title, not the address or what you highlighted.

## The menu

```mockup
title: Normal width, text highlighted
width: 760
height: 300
<div style="display:flex;flex-direction:column;height:280px">
  <div style="display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-2);border-bottom:1px solid var(--background-modifier-border)">
    <button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button><button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8"/><path d="M21 3v5h-5"/></svg></button>
    <div class="hel-omnibox" style="flex:1;min-width:0;white-space:nowrap;overflow:hidden">docs.example.com/api/rate-limits</div>
    <button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button>
  </div>
  <div class="web-browser-stage" style="position:relative;flex:1">
    <div class="web-browser-page" style="color:#222;padding:var(--size-4-4);box-sizing:border-box">
      <h3 style="color:#222;margin-top:0">Rate limits</h3>
      <p>Requests are limited per key. <span style="background:#b4d5fe">When you exceed the limit the API returns 429</span> with a retry-after header.</p>
    </div>
    <div class="menu" style="position:absolute;left:260px;top:80px">
      <div class="menu-item tappable selected"><div class="menu-item-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v6"/><path d="M9 10h6"/></svg></div><div class="menu-item-title">Open a session</div></div>
      <div class="menu-item tappable"><div class="menu-item-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></div><div class="menu-item-title">Create a ticket</div></div>
    </div>
  </div>
</div>
```

```mockup
title: Narrow pane (the header shows only the site name)
width: 340
height: 300
<div style="display:flex;flex-direction:column;height:280px">
  <div style="display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-2);border-bottom:1px solid var(--background-modifier-border)">
    <button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button><button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8"/><path d="M21 3v5h-5"/></svg></button>
    <div class="hel-omnibox" style="flex:1;min-width:0;white-space:nowrap;overflow:hidden">docs.example.com</div>
    <button class="clickable-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button>
  </div>
  <div class="web-browser-stage" style="position:relative;flex:1">
    <div class="web-browser-page" style="color:#222;padding:var(--size-4-4);box-sizing:border-box">
      <h3 style="color:#222;margin-top:0">Rate limits</h3>
      <p>Requests are limited per key. <span style="background:#b4d5fe">When you exceed the limit the API returns 429</span> with a retry-after header.</p>
    </div>
    <div class="menu" style="position:absolute;left:90px;top:80px">
      <div class="menu-item tappable selected"><div class="menu-item-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v6"/><path d="M9 10h6"/></svg></div><div class="menu-item-title">Open a session</div></div>
      <div class="menu-item tappable"><div class="menu-item-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></div><div class="menu-item-title">Create a ticket</div></div>
    </div>
  </div>
</div>
```

Two one-line items, icon and text, at the pointer. Near an edge the menu moves to stay inside the window.

## Open a session

Opens New session with the page attached. You type what you want and press Start.

```mockup
title: New session, normal width
width: 760
<div style="display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3)">
  <h4 style="margin:0">New session</h4>
  <div class="hel-composer is-card">
    <textarea class="hel-composer-input" rows="3" placeholder="What should this session do?"></textarea>
    <div class="hel-composer-footer"><span style="flex:1"></span><button class="hel-button mod-cta" aria-label="Send"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div>
  </div>
  <div class="hel-card is-compact helenite-context-card">
    <div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/></svg></span><div class="hel-card-title">Context</div><span class="hel-chip">Web page</span><button class="clickable-icon" aria-label="Remove context"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>
    <div class="hel-card-body"><dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Page</dt><dd class="hel-kv-value" style="overflow-wrap:anywhere">Rate limits - Example API <code>https://docs.example.com/api/rate-limits</code></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Selected text</dt><dd class="hel-kv-value"><blockquote class="helenite-context-quote">When you exceed the limit the API returns 429</blockquote></dd></div>
    </dl></div>
  </div>
</div>
```

```mockup
title: New session, narrow
width: 340
<div style="display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3)">
  <h4 style="margin:0">New session</h4>
  <div class="hel-composer is-card">
    <textarea class="hel-composer-input" rows="3" placeholder="What should this session do?"></textarea>
    <div class="hel-composer-footer"><span style="flex:1"></span><button class="hel-button mod-cta" aria-label="Send"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div>
  </div>
  <div class="hel-card is-compact helenite-context-card">
    <div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/></svg></span><div class="hel-card-title">Context</div><span class="hel-chip">Web page</span><button class="clickable-icon" aria-label="Remove context"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>
    <div class="hel-card-body"><dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Page</dt><dd class="hel-kv-value" style="overflow-wrap:anywhere">Rate limits - Example API <code>https://docs.example.com/api/rate-limits</code></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Selected text</dt><dd class="hel-kv-value"><blockquote class="helenite-context-quote">When you exceed the limit the API returns 429</blockquote></dd></div>
    </dl></div>
  </div>
</div>
```

With nothing highlighted, the "Selected text" row is left out.

## Create a ticket

Opens Add a ticket with the page's title already in the box and the page attached. Press the arrow to file it as it is, or say what needs doing first.

```mockup
title: Add a ticket, normal width
width: 760
<div style="display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3)">
  <h4 style="margin:0">Add a ticket</h4>
  <div class="hel-composer is-card">
    <textarea class="hel-composer-input" rows="3" placeholder="Describe the work.">Rate limits - Example API</textarea>
    <div class="hel-composer-footer"><span style="flex:1"></span><button class="hel-button mod-cta" aria-label="Send"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div>
  </div>
  <div class="hel-card is-compact helenite-context-card">
    <div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/></svg></span><div class="hel-card-title">Context</div><span class="hel-chip">Web page</span><button class="clickable-icon" aria-label="Remove context"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>
    <div class="hel-card-body"><dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Page</dt><dd class="hel-kv-value" style="overflow-wrap:anywhere">Rate limits - Example API <code>https://docs.example.com/api/rate-limits</code></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Selected text</dt><dd class="hel-kv-value"><blockquote class="helenite-context-quote">When you exceed the limit the API returns 429</blockquote></dd></div>
    </dl></div>
  </div>
</div>
```

```mockup
title: Add a ticket, narrow
width: 340
<div style="display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3)">
  <h4 style="margin:0">Add a ticket</h4>
  <div class="hel-composer is-card">
    <textarea class="hel-composer-input" rows="3" placeholder="Describe the work.">Rate limits - Example API</textarea>
    <div class="hel-composer-footer"><span style="flex:1"></span><button class="hel-button mod-cta" aria-label="Send"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div>
  </div>
  <div class="hel-card is-compact helenite-context-card">
    <div class="hel-card-head"><span class="hel-card-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/></svg></span><div class="hel-card-title">Context</div><span class="hel-chip">Web page</span><button class="clickable-icon" aria-label="Remove context"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>
    <div class="hel-card-body"><dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Page</dt><dd class="hel-kv-value" style="overflow-wrap:anywhere">Rate limits - Example API <code>https://docs.example.com/api/rate-limits</code></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Selected text</dt><dd class="hel-kv-value"><blockquote class="helenite-context-quote">When you exceed the limit the API returns 429</blockquote></dd></div>
    </dl></div>
  </div>
</div>
```

If you already had an unsent ticket typed in that box, it is kept and the title is not filled in.

## Decisions

All are my call; change any of them.

| Decision | Choice | Instead of |
|---|---|---|
| Placement | At the pointer, anywhere on a web page (links, images and text fields too; always about the page) | Only on highlighted text |
| Icon or text | Both | Icons only |
| Lines | One line per item | Two-line items with descriptions |
| Items | Just these two | Also Back, Reload, Copy |
| When empty | Nothing highlighted: same menu, no selected text. No page title: the address is used. Start page: no new menu. A feature turned off: its item is hidden | Greyed-out items |
| Open a session | New session opens filled in; nothing runs until you press Start | Starting at once, with no instruction, on text from a web page |
| Create a ticket | Add a ticket opens with the title filled in | Filing instantly, with no chance to say what is wanted |
| What is sent | Title, address, highlighted text (up to 2,000 characters). No screenshot | A picture of the page too |

## Not doing

Cut, copy, paste or link actions in this menu; screenshots of web pages; changes to the header's existing right-click.

## Build plan

All code is in the Helenite app repository (`helenite`), branched from an up-to-date `origin/main` (the local `main` checkout is far behind).

**Approach:** listen for the page's `context-menu` event in the Browser view and call the entry points the existing "about this" actions use (HELENITE-437). The renderer gets the selection and pointer position from the event, so no main-process or IPC change is needed.

**Parts reused:** `ui.menu`; the Context card (`ui.card`, `ui.chip`, `ui.keyValue`, `ui.button`); the `ui.composer` in New session and Add a ticket. **Missing parts:** none.

| File | Change |
|---|---|
| `plugins/core-web-browser/src/page-menu.ts` (new) | Build the context from `e.params` and the view's title; open `ui.menu` |
| `plugins/core-web-browser/src/view.ts` | In `attach()`, `on('context-menu', …)` calls it |
| `plugins/core-chats/src/context/block.ts` | Add kind `web`, label "Web page" (`ContextKind`, `KINDS`, `KIND_LABEL`) |
| `plugins/core-work-queue/src/main.ts`, `new-ticket-open.ts`, `new-ticket.ts` | Add `ticketAbout(context, suggest)`: opens the dialog; `suggest` fills the prompt only when the kept prompt is empty |
| `plugins/core-web-browser/test/web-browser.test.ts` | Tests below |

Steps:

1. Add the `web` kind, with a test that it survives `toBlock` and `parseBlock`.
2. Add `ticketAbout`, testing both an empty and a kept prompt.
3. Add the page menu. Context: `kind: 'web'`; `page`: the title, then the URL as inline code; `selection`: `clipSelection(params.selectionText)`, left out when empty. Title and URL are untrusted: one line each, backticks removed. Only for `http`, `https` and `file` pages.
4. "Open a session" (`message-square-plus`) calls `core-terminal.sessionAbout(ctx)`. "Create a ticket" (`ticket-plus`) calls `core-work-queue.ticketAbout(ctx, title || url)`. Hide an item whose method is missing; with both missing, open no menu.
5. Position: `params.x`/`y` plus the webview's `getBoundingClientRect()`, in the view's own document. The coordinate space is unverified: check it in the real app at 100% and 150% zoom, in a split and in a popout window.

Branch `heleniteex-9-browser-tabs` also edits the Browser plugin; expect a small merge if it lands first.

## How to check

- `pnpm --filter @helenite/core-web-browser test`: dispatch a fake `context-menu` event; assert both items, the context with and without a selection, and a hidden item when its plugin is off.
- `pnpm --filter @helenite/core-build test`, `pnpm typecheck`, `pnpm check:size`.
- `node extras/scripts/design-check.mjs plugins/core-web-browser`.
- In the app: right-click a page with and without highlighted text, try both items, click back into the page to close the menu. `view_screenshot` in light and dark, normal and narrow.
