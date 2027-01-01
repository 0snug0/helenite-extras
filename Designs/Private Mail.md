# Private Mail

Initiative: HELENITEEX-223 (relay tasks: HELENITE-1006, HELENITE-1007, HELENITE-1008)

A plugin that gives you an address to hand out, brings its mail into Helenite, and lets mail from you create tickets or ask an agent. Approve the drawings and the decisions below, then it is filed as tasks.

I recommend a plugin because it must take in mail in the background, create tickets and start agents, which a project app cannot do.

## How mail moves

```mermaid
flowchart LR
  s[Sender] --> r[Helenite relay]
  r --> f{Your filters}
  f -- spam or blocked --> x[Dropped or Spam]
  f -- forward --> g[Your Gmail]
  f -- keep --> h[Held until your Mac fetches it]
  h --> p[Inbox in Helenite]
  p -- from you, checks pass --> a[Ticket or agent]
  a --> o[Helenite answers you] --> g
```

Filtering and forwarding happen at the relay, so they work while your Mac is off. Commands run when your Mac is awake, and their answers go only to the Google address you sign in to Helenite with. Mail you write to other people takes another way: see [Sending](#sending).

## Inbox

Modelled on the old Inbox by Google: mail of one kind folds into a bundle, days group the list, and each row can be pinned, snoozed or marked done.

```mockup
title: Wide (hover a row for actions; click Purchases)
width: 760
height: 760
<style>
.m{display:flex;flex-direction:column;gap:var(--size-4-2);max-width:640px;margin:0 auto}
.bar{display:flex;gap:var(--size-4-2);align-items:center}.bar input{flex:1;min-width:0}
.day{color:var(--text-muted);font-weight:600;margin-top:var(--size-4-2)}
.group{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.r{display:flex;gap:var(--size-4-3);align-items:center;padding:var(--size-4-2) var(--size-4-3);border-top:1px solid var(--background-modifier-border);cursor:pointer}
.r:first-child{border-top:0}.r:hover{background:var(--background-modifier-hover)}
.av{flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--interactive-accent);color:var(--text-on-accent);font-weight:600}
.av.soft{background:var(--background-secondary);color:var(--text-muted)}
.t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t small,.when{color:var(--text-muted)}
.act{display:none;gap:var(--size-4-1)}.r:hover .act{display:flex}.r:hover .when{display:none}
.sub{background:var(--background-secondary);padding-left:var(--size-4-8)}
.ai{display:flex;flex-wrap:wrap;gap:var(--size-4-2);padding:0 var(--size-4-3) var(--size-4-3) calc(var(--size-4-3) * 2 + 32px)}
.dig{margin:0;padding:0 var(--size-4-3) var(--size-4-3) calc(var(--size-4-3) * 2 + 32px)}
.dig small{color:var(--text-muted)}
</style>
<div class="m">
<div class="bar"><input type="search" class="hel-input" placeholder="Search mail"><button class="hel-button" aria-label="Filters and addresses" title="Filters and addresses"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/></svg></button><button class="hel-button mod-cta" aria-label="New message" title="New message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></button></div>
<div class="day">Pinned</div>
<div class="group"><div class="r " ><span class="av ">C</span><div class="t"><b>City Library</b><br><small>A hold is ready until Friday</small></div><span class="when"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div></div>
<div class="day">Today</div>
<div class="group">
<div class="r " id="b"><span class="av soft"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 14H5zM9 10V6a3 3 0 0 1 6 0v4"/></svg></span><div class="t"><b>Purchases · 2</b><br><small>Bandcamp: your receipt · Bike shop: order shipped</small></div><span class="when"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div>
<div id="kids" hidden><div class="r sub" ><span class="av ">B</span><div class="t"><b>Bandcamp</b><br><small>Your receipt · shop.lugo</small></div><span class="when">9:12</span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div><div class="r sub" ><span class="av ">B</span><div class="t"><b>Bike shop</b><br><small>Order shipped · shop.lugo</small></div><span class="when">7:30</span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div></div>
<div class="r " ><span class="av ">M</span><div class="t"><b>Maya</b><br><small>Dinner on Saturday? Know a good place near you?</small></div><span class="when">10:04</span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div>
<div class="ai"><button class="hel-button"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg> Look up restaurants near me</button><button class="hel-button"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg> Check my Saturday</button><button class="hel-button"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg> Draft a reply</button></div>
<div class="r " ><span class="av soft"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/></svg></span><div class="t"><b>Newsletters · 5</b><br><small>The Weekly Build, Synth Digest and 3 more</small></div><span class="when"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div>
<div class="dig">Picked for you: <b>The Weekly Build</b> has a piece on plugin APIs. <b>Synth Digest</b> reviews a small sampler.<br><small>Because you open most posts on plugins and music gear. 3 others skipped.</small></div>
</div>
<div class="day">Yesterday</div>
<div class="group"><div class="r " ><span class="av soft"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span><div class="t"><b>You: ticket: fix the login page</b><br><small>Ticket created · Commands</small></div><span class="when">18:20</span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div></div>
</div>
<script>b.addEventListener('click',()=>{kids.hidden=!kids.hidden});</script>
```

```mockup
title: Narrow (side bar or phone)
width: 340
height: 620
<style>
.m{display:flex;flex-direction:column;gap:var(--size-4-2);max-width:640px;margin:0 auto}
.bar{display:flex;gap:var(--size-4-2);align-items:center}.bar input{flex:1;min-width:0}
.day{color:var(--text-muted);font-weight:600;margin-top:var(--size-4-2)}
.group{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.r{display:flex;gap:var(--size-4-3);align-items:center;padding:var(--size-4-2) var(--size-4-3);border-top:1px solid var(--background-modifier-border);cursor:pointer}
.r:first-child{border-top:0}.r:hover{background:var(--background-modifier-hover)}
.av{flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--interactive-accent);color:var(--text-on-accent);font-weight:600}
.av.soft{background:var(--background-secondary);color:var(--text-muted)}
.t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t small,.when{color:var(--text-muted)}
.act{display:none;gap:var(--size-4-1)}.r:hover .act{display:flex}.r:hover .when{display:none}
.sub{background:var(--background-secondary);padding-left:var(--size-4-8)}
.ai{display:flex;flex-wrap:wrap;gap:var(--size-4-2);padding:0 var(--size-4-3) var(--size-4-3) calc(var(--size-4-3) * 2 + 32px)}
.dig{margin:0;padding:0 var(--size-4-3) var(--size-4-3) calc(var(--size-4-3) * 2 + 32px)}
.dig small{color:var(--text-muted)}
</style>
<div class="m">
<div class="bar"><input type="search" class="hel-input" placeholder="Search mail"><button class="hel-button" aria-label="Filters and addresses"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/></svg></button><button class="hel-button mod-cta" aria-label="New message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></button></div>
<div class="day">Today</div>
<div class="group"><div class="r " ><span class="av soft"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 14H5zM9 10V6a3 3 0 0 1 6 0v4"/></svg></span><div class="t"><b>Purchases · 2</b><br><small>Bandcamp, Bike shop</small></div><span class="when"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div><div class="r " ><span class="av ">M</span><div class="t"><b>Maya</b><br><small>Dinner on Saturday?</small></div><span class="when">10:04</span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div>
<div class="ai"><button class="hel-button"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg> Restaurants near me</button><button class="hel-button"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg> Draft a reply</button></div><div class="r " ><span class="av soft"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/></svg></span><div class="t"><b>Newsletters · 5</b><br><small>The Weekly Build and 4 more</small></div><span class="when"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="act"><button class="hel-button" aria-label="Pin" title="Pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 4h6l-1 6 3 4H7l3-4z"/></svg></button><button class="hel-button" aria-label="Snooze" title="Snooze"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button><button class="hel-button" aria-label="Done" title="Done"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></span></div>
<div class="dig">Picked for you: <b>The Weekly Build</b> has a piece on plugin APIs. <b>Synth Digest</b> reviews a small sampler.<br><small>Because you open most posts on plugins and music gear. 3 others skipped.</small></div></div>
</div>
```

A message opens in the same tab with the list's width, and Back returns to your place. Bundles are Purchases, Newsletters, Updates and any you ask the agent for; people always show on their own row. Done mail leaves the list and stays searchable. Spam and Commands are reached from the filters button.

### What the AI does

Your agent reads each new message and offers up to three next steps under it. A step runs only when you click it.

| Mail | It offers |
| --- | --- |
| Maya, dinner on Saturday | Look up restaurants near you, check your Saturday, draft a reply |
| A library hold | Add the pick-up date to your calendar |
| A receipt or shipping note | Track the package, save the receipt as a note |
| Newsletters | One digest of what you are likely to care about, and why |

It looks things up, drafts and files. It never buys, books, or sends anything; a draft waits for you to send it.

## Addresses, filters and sending

```mockup
title: The settings screen
width: 620
height: 640
<div style="display:flex; flex-direction:column; gap: var(--size-4-3)">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Addresses</div></div><div class="hel-card-body">lugo@helenite.app · on<br>shop.lugo@helenite.app · on<br>news.lugo@helenite.app · off</div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Filters</div></div><div class="hel-card-body">Mail to shop: forward to Gmail<br>From *@promo.example: spam<br><br><div class="hel-composer is-card"><textarea class="hel-composer-input" placeholder="Tell the agent: send receipts to my Gmail, drop newsletters"></textarea></div></div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Commands</div></div><div class="hel-card-body">Only from: you@gmail.com<br>"ticket:" in the subject files a ticket; anything else asks the agent<br>Answers go to you@gmail.com</div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Sending</div></div><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label" for="via">For new messages and replies to other people</label><div class="hel-field-control"><select id="via" class="hel-select dropdown"><option>Not set up</option><option>Resend (your key)</option><option>Your Gmail (opens a draft)</option></select></div></div></div></div>
</div>
```

The agent proposes filter rules and you approve them before they apply. When answers cannot be sent, the Commands card says "Answers cannot be emailed now" in place of the address.

## Widget (small)

```mockup
title: Small widget; a click opens the inbox
width: 320
height: 150
<div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">3 unread</div></div><div class="hel-card-body"><b>Bandcamp</b> · 9:12<br>Your receipt</div></div>
```

With no mail it says "No unread mail". If the relay cannot be reached it says so and when it last checked.

## Sending

There are two separate things, and no default between them. Helenite never writes to other people.

| What | How | Goes to |
| --- | --- | --- |
| Answers to commands | Helenite. Nothing to set up, 50 a day | Only the Google address you sign in with |
| New messages and replies | Resend with your key, or a draft in your Gmail | Anyone |

### New message and reply

The setting has three values and starts at **Not set up**.

| Setting | Setup | What the button does | Cost |
| --- | --- | --- | --- |
| Not set up | None | **Set up sending** opens the settings screen | None |
| Resend | Make an account, verify a domain of your own, paste the key | **Send** sends it | Free up to 3,000 a month and 100 a day |
| Your Gmail | Connect your Google account | **Open in Gmail** makes a draft there and opens it; you press Send in Gmail | Free, but the mail shows your Gmail address |

```mockup
title: Writing when sending is not set up
width: 620
height: 480
<style>
.c{display:flex;flex-direction:column;gap:var(--size-4-3)}
.c textarea{width:100%;min-height:140px;resize:vertical}
.foot{display:flex;justify-content:flex-end}
</style>
<div class="c">
<div class="hel-field is-fill"><label class="hel-field-label" for="to">To</label><div class="hel-field-control"><input id="to" type="text" class="hel-input" value="maya@example.com"></div></div>
<div class="hel-field is-fill"><label class="hel-field-label" for="su">Subject</label><div class="hel-field-control"><input id="su" type="text" class="hel-input" value="Re: Dinner on Saturday?"></div></div>
<div class="hel-field is-fill"><label class="hel-field-label" for="ms">Message</label><div class="hel-field-control"><textarea id="ms" class="hel-input is-multiline">Saturday works. There is a small Thai place two streets from me, shall I book for seven?</textarea></div></div>
<div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">To write to other people, connect your Gmail or add a Resend key.</div></div>
<div class="foot"><button class="hel-button mod-cta">Set up sending</button></div>
</div>
```

```mockup
title: The same, narrow
width: 340
height: 500
<style>
.c{display:flex;flex-direction:column;gap:var(--size-4-3)}
.c textarea{width:100%;min-height:140px;resize:vertical}
.foot{display:flex;justify-content:flex-end}
</style>
<div class="c">
<div class="hel-field is-fill"><label class="hel-field-label" for="to">To</label><div class="hel-field-control"><input id="to" type="text" class="hel-input" value="maya@example.com"></div></div>
<div class="hel-field is-fill"><label class="hel-field-label" for="su">Subject</label><div class="hel-field-control"><input id="su" type="text" class="hel-input" value="Re: Dinner on Saturday?"></div></div>
<div class="hel-field is-fill"><label class="hel-field-label" for="ms">Message</label><div class="hel-field-control"><textarea id="ms" class="hel-input is-multiline">Saturday works. There is a small Thai place two streets from me, shall I book for seven?</textarea></div></div>
<div class="hel-callout callout is-info" data-callout="info"><div class="hel-callout-text">To write to other people, connect your Gmail or add a Resend key.</div></div>
<div class="foot"><button class="hel-button mod-cta">Set up sending</button></div>
</div>
```

Look at the callout and the button: you can write at once, and the draft is kept while you set up sending.

- **Resend:** From is an address on your own domain, never `@helenite.app`, because receivers would refuse that (its DMARC record says `p=reject`). Reply-To is the Helenite address the message came to, so answers come back to this inbox. For a new message it is `<username>@helenite.app`, and it is left out when that address is off.
- **Gmail:** the message shows as a draft in Gmail, not as sent.
- **A failure** is shown, and the draft is kept.

Resend's price comes from third-party pages, so check it on Resend's own page.

### Answers to commands

- The answer comes from the address you sent the command to, with "Re:" and your subject, in the same thread.
- It is saved in the thread before it is sent. If sending fails it stays there with "Not sent" and the reason. If helenite.app could not be reached it says "May have been sent". Nothing is sent again by itself.
- A command from another address on your list is still answered at your Google address.

### Replies to an answer

When you reply to an answer, the reply joins its thread and goes to the agent with the whole thread. It passes the same sender checks as a command. It never files a second ticket, although its subject reads "Re: ticket: …".

### Loops

A message marked as automatic (an `Auto-Submitted` header with any value but `no`, an empty one included) runs nothing and gets no answer. It is still kept in the inbox. This stops a mailbox that replies or forwards by itself from going round in circles with the agent.

## Address

Addresses are on `helenite.app` for now, for example `lugo@helenite.app`. A short domain as a paid perk is left for later.

## Decisions

- **Yours:** plugin, Helenite hosted, inbox, Gmail forwarding, agent filters, commands by email, several aliases, reactive, small widget, an easy way to send.
- **Yours** (1 January 2027): Helenite sends only to the Google address you sign in with. Cloudflare's [terms](https://www.cloudflare.com/service-specific-terms-developer-platform/#cloudflare-email-service) allow only mail that answers or updates our own users. So mail to other people needs your Resend key or your Gmail.
- **Mine:** with Gmail, Helenite makes a draft and you press Send there. Helenite has no way to send through your Gmail, on purpose, and this keeps it so.
- **Mine:** mail marked as automatic never runs a command, so two mailboxes cannot answer each other forever.
- **Mine:** the relay keeps a message only until your Mac fetches it, and 30 days at most. Today it stores no content apart from hosted sites, so the privacy wording changes.
- **Mine:** a command runs only if its whole From address is on your list and the mail passes DMARC, or DKIM for the same domain as in From. A DKIM pass for another domain does not count, because anyone can sign with their own. All other mail text is treated as untrusted, and agents never follow it.
- **Mine:** aliases look like `shop.lugo@`, each can be switched off, 10 free. Names such as `abuse` and `postmaster` are reserved.
- **Mine:** pin, snooze, done and bundles are part of the inbox; bundles are sorted by rules, and the agent adds rules when you ask.
- **Yours:** action suggestions and a newsletter summary; no booking or buying.
- **Mine:** "your history" is what you open, pin and mark done in this inbox, kept on your Mac. It does not read your browsing or other mail.
- **Mine:** the agent on your Mac reads the mail, so its text goes to your model provider. A switch turns this off. Suggestions come from a fixed list of safe steps, so text inside a mail cannot invent one.
- **Mine:** limits on sending and on mail size, and a way to block an account, from the first version, because you are responsible for abuse on a hosted domain.

## Where your data is kept

Your mail is kept in a small database inside your project, on this Mac; the Helenite relay holds a message only until this Mac has fetched it.

## What you need to do

- No domain to buy: `helenite.app` is live with Cloudflare mail routing on. Existing rules there are left alone.
- Your cost as the owner: Cloudflare's Workers plan, about $5 a month with 3,000 sends included, then $0.35 per 1,000. Sending is already on. The price comes from third-party pages, so check it on Cloudflare's own page.
- The relay work happens in the `helenite` repository, the plugin here.

## Not in the first version

Calendar invites, reading your existing Gmail, receiving mail on your own domain, and sending newsletters.
