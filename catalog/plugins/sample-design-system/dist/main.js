"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => SampleDesignSystemPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite11 = require("helenite");

// src/data.ts
var STATUSES = [
  { id: "todo", text: "To do", tone: "default" },
  { id: "doing", text: "Doing", tone: "accent" },
  { id: "done", text: "Done", tone: "success" }
];
var count = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;
var statusOf = (item) => STATUSES.find((s) => s.id === item.status) ?? STATUSES[0];
var SEED = [
  { id: "1", name: "Reading list", kind: "note", status: "doing", pinned: true },
  { id: "2", name: "Design references", kind: "link", status: "todo", pinned: false },
  { id: "3", name: "Weekly review", kind: "note", status: "todo", pinned: false },
  { id: "4", name: "Release checklist", kind: "note", status: "done", pinned: false }
];
function readData(saved) {
  const s = saved ?? {};
  const items = s.items ?? SEED;
  return {
    items: items.map((i) => ({ ...i, status: i.status ?? "todo", pinned: i.pinned ?? false })),
    density: s.density ?? "detailed",
    scope: s.scope ?? "all",
    panelSize: s.panelSize,
    tabAt: s.tabAt
  };
}

// src/settings.ts
var import_obsidian = require("obsidian");
var import_helenite2 = require("helenite");

// src/item-parts.ts
var import_helenite = require("helenite");
function itemTable(el, plugin, rows, onRemoved) {
  return import_helenite.ui.table(el, {
    columns: [
      { key: "name", title: "Name", cell: (r) => r.name },
      { key: "kind", title: "Kind", fit: true, cell: (r, td) => void import_helenite.ui.badge(td, r.kind) },
      { key: "status", title: "Status", fit: true, cell: (r, td) => void import_helenite.ui.statusText(td, statusOf(r).text, statusOf(r).tone) }
    ],
    rows,
    empty: "No items yet.",
    // `delete` asks before it runs, naming the item.
    actions: (r, cell) => void import_helenite.ui.action(cell, "delete", {
      app: plugin.app,
      subject: r.name,
      onClick: async () => {
        await plugin.remove(r);
        onRemoved?.();
      }
    })
  });
}
function itemMenu(plugin, item) {
  return [
    { title: "Open", icon: "panel-right-open", onClick: () => void openItem(plugin, item) },
    { title: "Rename", icon: "pencil", onClick: () => void plugin.rename(item) },
    "separator",
    ...STATUSES.map((s) => ({ title: s.text, checked: item.status === s.id, onClick: () => void plugin.move(item.id, s.id) })),
    "separator",
    {
      title: "Delete",
      icon: "trash-2",
      danger: true,
      onClick: () => void import_helenite.ui.confirm(plugin.app, {
        title: `Delete ${item.name}`,
        message: `Delete ${item.name}? This cannot be undone.`,
        action: "Delete",
        danger: true,
        onConfirm: () => plugin.remove(item)
      })
    }
  ];
}
function openItem(plugin, item) {
  let name = item.name;
  return import_helenite.ui.dialog(plugin.app, {
    title: "Edit item",
    width: "wide",
    render: (body, ctx) => {
      const { main, side } = ctx.sidePanel();
      import_helenite.ui.textInput(import_helenite.ui.field(main, { label: "Name", fill: true }).control, { value: name, onInput: (v) => name = v });
      import_helenite.ui.keyValue(side, [
        { key: "Kind", value: item.kind },
        { key: "Status", value: statusOf(item).text },
        { key: "Pinned", value: item.pinned ? "Yes" : "No" }
      ]);
    },
    actions: [{
      text: "Save",
      variant: "primary",
      onClick: async (ctx) => {
        if (!name.trim()) throw new Error("Enter a name.");
        item.name = name.trim();
        await plugin.save();
        ctx.close(null);
      }
    }]
  });
}

// src/settings.ts
var SampleSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    const { plugin } = this;
    const el = this.containerEl;
    el.empty();
    const items = import_helenite2.ui.settings.section(el, "Items");
    const manage = import_helenite2.ui.settings.subpageRow(this.app, items, {
      name: "Manage items",
      desc: count(plugin.data.items.length, "item"),
      title: "Items",
      // The tab stays drawn under the sub-page, so a change there updates this row too.
      render: (page) => this.renderItems(page, () => manage.setDesc(count(plugin.data.items.length, "item")))
    });
    import_helenite2.ui.settings.summaryRow(items, {
      name: "About this sample",
      desc: "Where to see every part.",
      chevron: true,
      onClick: () => import_helenite2.ui.settings.openSubpage(this.app, "About this sample", (page) => {
        import_helenite2.ui.callout(page, { tone: "info", text: "The component ribbon icon, or the command \u201CShow design-system parts\u201D, opens a tab with every part." });
      })
    });
    const lines = new import_helenite2.ui.settings.row(items).setName("Two-line rows").setDesc("Show details under each item.").addToggle((t) => t.setValue(plugin.data.density === "detailed").onChange((on) => {
      plugin.data.density = on ? "detailed" : "compact";
      void plugin.save();
    }));
    import_helenite2.ui.settings.saves(lines, plugin, "density", "compact");
    new import_helenite2.ui.settings.row(items).setName("Sync").setDesc("Not available in this sample.").addDropdown((d) => d.addOption("off", "Off")).setDisabled(true);
    const access = import_helenite2.ui.settings.section(el, "Access", { desc: "Demo values: nothing is shared." });
    const card = import_helenite2.ui.settings.card(access, { name: "Item sync", desc: "sample", icon: "refresh-cw", status: { text: "Not connected", tone: "warning" } });
    import_helenite2.ui.action(card.head.controlEl, "reconnect", { onClick: () => card.setStatus({ text: "Connected", tone: "success" }) });
    import_helenite2.ui.settings.vaultScope(card.body, {
      value: plugin.data.scope,
      vaults: [{ id: "work", name: "Work" }, { id: "notes", name: "Notes" }, { id: "old", name: "Archive", disabled: "Closed project" }],
      confirmAll: () => import_helenite2.ui.confirm(this.app, { title: "Allow all projects", message: "Let every project use item sync?", action: "Allow all" }),
      onChange: (scope) => {
        plugin.data.scope = scope;
        void plugin.save();
      }
    });
    this.renderProjects(import_helenite2.ui.settings.section(el, "Projects", { desc: "Demo values: nothing is saved." }));
  }
  /** The two parts that say which project. `?.`: a Helenite from before December 2026 does not have them. */
  renderProjects(rows) {
    const filter = new import_helenite2.ui.settings.row(rows).setName("Project filter").setDesc("First in the header of a page that holds more than one project.");
    const drawFilter = (value) => {
      filter.controlEl.empty();
      import_helenite2.ui.projectFilter?.(filter.controlEl, { project: "Garden", value, onChange: drawFilter });
    };
    drawFilter("this");
    const sort = new import_helenite2.ui.settings.row(rows).setName("Sort by").setDesc("The folder icon sets this row for one project only.").addDropdown((d) => d.addOptions({ name: "Name", due: "Due date" }));
    const here = import_helenite2.ui.settings.onlyHere?.(sort, { project: "Garden", on: true, all: "Name", onChange: (on) => here?.update({ on, all: "Name" }) });
  }
  renderItems(page, onChange) {
    const table = itemTable(page, this.plugin, this.plugin.data.items, () => {
      table.setRows(this.plugin.data.items);
      onChange();
    });
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite10 = require("helenite");

// src/pages/board.ts
var import_helenite3 = require("helenite");
function drawBoardList(el, plugin) {
  import_helenite3.ui.button(import_helenite3.ui.toolbar(el, { label: "Board" }), { text: "Add item", icon: "plus", variant: "primary", onClick: () => void plugin.addItem() });
  for (const status of STATUSES) {
    const items = plugin.data.items.filter((i) => i.status === status.id);
    const group = import_helenite3.ui.listGroup(el, { title: status.text, count: items.length });
    for (const item of items) {
      import_helenite3.ui.listRow(group.body, { title: item.name, meta: item.kind, onClick: () => void openItem(plugin, item), menu: () => itemMenu(plugin, item) });
    }
  }
}
function drawBoard(el, plugin, hold) {
  const board = import_helenite3.ui.board(el, {
    label: "Items",
    onDragStart: () => hold(true),
    onDragEnd: () => hold(false),
    onDrop: (id, lane, index) => {
      const status = STATUSES.find((s) => s.id === lane);
      if (status) void plugin.move(id, status.id, index);
    }
  });
  for (const status of STATUSES) {
    const items = plugin.data.items.filter((i) => i.status === status.id);
    const lane = board.lane({ id: status.id, label: status.text, title: status.text, onTitleClick: () => import_helenite3.ui.notice(`${items.length} in ${status.text}`) });
    import_helenite3.ui.badge(lane.head, String(items.length), status.tone);
    if (!items.length) import_helenite3.ui.emptyState(lane.list, "No items", { variant: "inline" });
    for (const item of items) {
      const card = lane.card({
        id: item.id,
        label: item.name,
        onOpen: () => void openItem(plugin, item),
        check: { checked: status.id === "done", label: `Done: ${item.name}`, onToggle: (done) => void plugin.move(item.id, done ? "done" : "todo", 0) }
      });
      card.content.setText(item.name);
      import_helenite3.ui.moreButton(card.actions, () => itemMenu(plugin, item));
      import_helenite3.ui.badge(card.meta, item.kind);
      if (item.pinned) import_helenite3.ui.chip(card.meta, "Pinned", { tone: "accent" });
    }
    if (status.id === "todo") import_helenite3.ui.button(lane.footer, { text: "Add item", icon: "plus", variant: "link", onClick: () => void plugin.addItem() });
  }
}

// src/pages/cards.ts
var import_helenite4 = require("helenite");
function drawCards(el) {
  const card = import_helenite4.ui.card(import_helenite4.ui.settings.section(el, "Card"), { title: "Reading list", icon: "file-text" });
  import_helenite4.ui.statusText(card.body, "Synced a minute ago", "success");
  import_helenite4.ui.button(card.footer, { text: "Open", onClick: () => void import_helenite4.ui.notice("Opened Reading list") });
  const warning = import_helenite4.ui.card(import_helenite4.ui.settings.section(el, "Card that needs attention"), { title: "Which folder?", icon: "circle-help", tone: "warning", attention: true });
  import_helenite4.ui.choiceList(warning.body, {
    label: "Folder",
    options: [{ value: "notes", text: "Notes", key: "1" }, { value: "archive", text: "Archive", key: "2" }],
    onChange: (v) => void import_helenite4.ui.notice(`Picked ${v}`)
  });
  const more = import_helenite4.ui.disclosure(import_helenite4.ui.settings.section(el, "Disclosure"), { title: "About this list", summary: "Notes and links", open: true });
  import_helenite4.ui.badge(more.lead, "1", "accent");
  import_helenite4.ui.keyValue(more.body, [
    { key: "Folder", value: "Notes/Lists" },
    { key: "Kinds", value: ["note", "link"], isNew: (k) => k === "link" },
    { key: "Secrets", value: [], empty: "None" }
  ]);
  import_helenite4.ui.breadcrumbs(import_helenite4.ui.settings.section(el, "Breadcrumbs"), {
    items: [{ id: "garden", text: "Garden" }, { id: "beds", text: "Beds" }, { id: "roses", text: "Roses" }],
    onSelect: (id) => import_helenite4.ui.notice(`Open ${id}`)
  });
  const contents = import_helenite4.ui.toc(import_helenite4.ui.settings.section(el, "Table of contents"), {
    items: [{ id: "card", text: "Card" }, { id: "disclosure", text: "Disclosure", level: 2 }, { id: "code", text: "Code block" }],
    active: "card",
    onSelect: (id) => contents.setActive(id)
  });
  drawPeek(el);
  import_helenite4.ui.codeBlock(import_helenite4.ui.settings.section(el, "Code block"), "const card = ui.card(el, { title: 'Reading list', icon: 'file-text' });\nui.statusText(card.body, 'Synced a minute ago', 'success');", { label: "Card code" });
  import_helenite4.ui.diff(import_helenite4.ui.settings.section(el, "Changed lines"), [
    { kind: "gap", count: 4 },
    { kind: "same", text: "## Reading list" },
    { kind: "removed", text: "Two notes to read." },
    { kind: "added", text: "Three notes to read." }
  ], {
    label: "Changes to the reading list",
    lineAction: { icon: "copy", label: "Copy this line", onClick: (at) => void navigator.clipboard.writeText(at.line.text) },
    onLine: (at) => {
      if (at.line.kind === "added") import_helenite4.ui.threadText(at.under(), "A place under a line, for a remark.");
    }
  });
  const heading = import_helenite4.ui.sectionHeading(el, { title: "Collection", extra: "3 items", level: 3 });
  import_helenite4.ui.button(heading.actions, { text: "Refresh", onClick: () => void import_helenite4.ui.notice("Up to date") });
  import_helenite4.ui.statTiles(el, [{ value: "3", label: "Items", onClick: () => void import_helenite4.ui.notice("3 items") }, { value: "1", label: "Unread" }]);
  const shares = [{ label: "Notes", value: 12, text: "12 items" }, { label: "Links", value: 4, text: "4 items" }];
  import_helenite4.ui.pie(el, { label: "Share of items by kind", slices: shares });
  import_helenite4.ui.statusText(el, shares.map((s, i) => `${s.label}: ${import_helenite4.ui.pieColor(i)}`).join(", "));
  const grid = import_helenite4.ui.mediaGrid(el, { minWidth: 120 });
  for (const title of ["Reading list", "Ideas"]) {
    const item = import_helenite4.ui.mediaCard(grid, { art: { title }, title });
    import_helenite4.ui.rating(item.body, { value: 4 });
    import_helenite4.ui.figures(item.body, [{ text: "12", label: "Notes", icon: "file-text" }]);
    import_helenite4.ui.button(item.footer, { text: "Open", onClick: () => void import_helenite4.ui.notice(`Opened ${title}`) });
  }
  import_helenite4.ui.artwork(import_helenite4.ui.mediaGrid(el, { layout: "strip", minWidth: 80 }), { title: "No cover", onClick: () => void import_helenite4.ui.notice("No cover yet") });
  import_helenite4.ui.monthGrid(import_helenite4.ui.settings.section(el, "Month"), { month: /* @__PURE__ */ new Date(), events: (day) => day.endsWith("-15") ? [{ title: "Review", lead: "9:00" }] : [] });
  const counted = import_helenite4.ui.settings.section(el, "Month of counts");
  import_helenite4.ui.monthGrid(counted, { month: /* @__PURE__ */ new Date(), oneLine: true, max: 1, picked: `${(/* @__PURE__ */ new Date()).toISOString().slice(0, 7)}-16`, events: (day) => /-(02|09|16)$/.test(day) ? [{ title: "4", tooltip: "4 finished" }] : [] });
  const talk = import_helenite4.ui.thread(import_helenite4.ui.settings.section(el, "Thread"));
  talk.event("Nov 26, 9:00 AM \xB7 Item added");
  const asked = talk.entry();
  import_helenite4.ui.threadText(import_helenite4.ui.card(asked.el, { compact: true, title: "Ada", icon: "user" }).body, "Should this go in the archive?");
  const answer = asked.replies().entry();
  import_helenite4.ui.threadText(import_helenite4.ui.card(answer.el, { compact: true, title: "You", icon: "user", tone: "accent" }).body, "Not yet.\nAfter the review.");
  const chat = import_helenite4.ui.chat(import_helenite4.ui.settings.section(el, "Chat"));
  chat.system("Nov 26, 9:00 AM \xB7 Item added");
  const question = chat.message({ author: "Ada", icon: "user", meta: "9:02 AM" });
  import_helenite4.ui.threadText(question.body, "Should this go in the archive?");
  import_helenite4.ui.threadText(chat.message({ side: "end", meta: "9:05 AM" }).body, "Not yet.");
  const room = import_helenite4.ui.chat(import_helenite4.ui.settings.section(el, "Chat, flat"), { look: "flat" });
  const built = room.message({ author: "Marcus", role: "Engineer", face: { text: "Marcus", color: "blue" }, meta: "9:31 AM" });
  import_helenite4.ui.threadText(built.body, "The map works, the list is next.");
  built.fold({ summary: "Edited 3 files, ran 2 commands" }).body.system("Edited map.ts");
  built.reactions([{ emoji: "\u{1F44D}", count: 1, mine: true, label: "You" }]);
  import_helenite4.ui.threadText(room.message({ side: "end", author: "You", face: { text: "You" }, meta: "9:40 AM" }).body, "Keep the old page until this is done.");
  import_helenite4.ui.linkCard(el, { icon: "list-todo", title: "APP-12 Show the packing list", meta: "Working", onClick: () => import_helenite4.ui.notice("Opens the ticket") });
  import_helenite4.ui.pictureChoice(el, {
    label: "Which layout?",
    options: ["One list", "A card per person"].map((label) => ({ label, draw: (at) => void import_helenite4.ui.card(at, { title: label, compact: true }).body.append("Tent, stove, map") })),
    onPick: (i) => import_helenite4.ui.notice(i ? "A card per person" : "One list")
  });
  const long = el.createDiv({ text: "Each person has a card with what they carry. ".repeat(20) });
  import_helenite4.ui.clip(long, { lines: 3 });
  const shelfNames = ["Reading list", "Ideas"];
  const bar = import_helenite4.ui.omnibox(import_helenite4.ui.settings.section(el, "Address bar"), {
    icon: "file-text",
    onQuery: (q) => bar.setResults([{ title: "Shelves", rows: shelfNames.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((title) => ({ title, icon: "file-text" })) }]),
    onChoose: (row) => void import_helenite4.ui.notice(`Opened ${row.title}`)
  });
  bar.locationEl.setText("Reading list");
  const shelves = [{ name: "Reading list", notes: "12" }, { name: "Ideas", notes: "4" }];
  const layout = import_helenite4.ui.responsive(import_helenite4.ui.settings.section(el, "Responsive layout"), {
    render: (area, format) => {
      if (format === "narrow") for (const s of shelves) import_helenite4.ui.listRow(area, { title: s.name, meta: s.notes });
      else import_helenite4.ui.table(area, { columns: [{ key: "name", title: "Shelf", cell: (s) => s.name }, { key: "notes", title: "Notes", cell: (s) => s.notes }], rows: shelves });
    }
  });
  const wrapping = import_helenite4.ui.columnGrid(import_helenite4.ui.settings.section(el, "Column grid"), { min: 200 });
  for (const s of shelves) import_helenite4.ui.card(wrapping, { title: s.name, compact: true });
  const md = import_helenite4.ui.masterDetail(import_helenite4.ui.settings.section(el, "List and item"), { onBack: () => md.setOpen(false) });
  for (const s of shelves) import_helenite4.ui.listRow(md.master, { title: s.name, onClick: () => {
    md.detail.setText(s.name);
    md.setOpen(true);
  } });
  let drawer = null;
  const closeDrawer = () => {
    drawer?.destroy();
    drawer = null;
  };
  const opener = import_helenite4.ui.button(import_helenite4.ui.settings.section(el, "Drawer"), {
    text: "About the reading list",
    onClick: () => {
      const close = () => {
        closeDrawer();
        opener.el.focus();
      };
      drawer = import_helenite4.ui.drawer({ label: "Reading list", page: el.parentElement, onClose: close });
      drawer.head.createDiv({ text: "Reading list" });
      import_helenite4.ui.button(drawer.head, { variant: "icon", icon: "x", label: "Close", onClick: close });
      import_helenite4.ui.keyValue(drawer.body, [{ key: "Folder", value: "Notes/Lists" }]);
    }
  });
  const status = import_helenite4.ui.statusText(el, `Format: ${layout.format}`);
  const watch = import_helenite4.ui.watchFormat(layout.el, (format) => status.setText(`Format: ${format}`));
  return () => {
    layout.stop();
    md.stop();
    closeDrawer();
    watch.stop();
  };
}
function drawPeek(el) {
  if (!import_helenite4.ui.peek) return;
  const notes = ["Reading list", "Ideas", "Packing for the trip", "Questions for Ada", "Recipes to try"];
  const draw = (parent, count2) => {
    const card2 = import_helenite4.ui.card(parent, { title: "Pinned notes", compact: true });
    for (const title of notes.slice(0, count2)) import_helenite4.ui.listRow(card2.body, { title, icon: "file-text" });
    return card2;
  };
  const card = draw(import_helenite4.ui.settings.section(el, "Card that grows"), 2);
  const more = import_helenite4.ui.button(card.body, { text: `+${notes.length - 2} more`, variant: "link" });
  import_helenite4.ui.peek(card.el, { label: "All pinned notes", draw: (parent) => void draw(parent, notes.length), triggers: [more.el] });
}

// src/pages/dialogs.ts
var import_helenite6 = require("helenite");

// src/pages/floating.ts
var import_helenite5 = require("helenite");
function drawFloating(el, plugin, host) {
  if (!import_helenite5.ui.floatingButton) return () => {
  };
  let peek = null;
  const closePeek = () => {
    peek?.close();
    peek = null;
  };
  const orb = import_helenite5.ui.floatingButton(host, {
    state: { reply: true },
    size: plugin.data.panelSize,
    onResize: (size) => {
      plugin.data.panelSize = size;
      void plugin.save();
    },
    at: plugin.data.tabAt,
    onMove: (at) => {
      plugin.data.tabAt = at;
      void plugin.save();
    },
    // Opening it reads the reply.
    onToggle: (open) => {
      if (!open) return;
      closePeek();
      orb.setState({});
    }
  });
  orb.panel.title({ text: "Reading list", tone: "accent", statusLabel: "Open" });
  const talk = import_helenite5.ui.chat(orb.panel.body);
  const say = (text) => import_helenite5.ui.threadText(talk.message({ side: "end" }).body, text);
  import_helenite5.ui.threadText(talk.message({ author: "Ada", icon: "user" }).body, "Should this go in the archive?");
  import_helenite5.ui.button(orb.panel.actions, { variant: "icon", icon: "check", label: "Mark as done", onClick: () => void import_helenite5.ui.notice("Done") });
  import_helenite5.ui.composer(orb.panel.foot, { layout: "card", submitIcon: "arrow-up", placeholder: "Reply\u2026", onSubmit: (text) => void say(text) });
  const controls = import_helenite5.ui.toolbar(import_helenite5.ui.settings.section(el, "Floating button"), { label: "Floating button" });
  import_helenite5.ui.button(controls, {
    text: "Peek",
    onClick: () => {
      orb.setOpen(false);
      const shown = orb.peek({ title: "Reading list", tone: "accent", statusLabel: "Open", text: "Should this go in the archive?", onClick: () => orb.setOpen(true) });
      peek = shown;
      import_helenite5.ui.button(shown.head, { variant: "icon", icon: "x", label: "Dismiss", onClick: closePeek });
      import_helenite5.ui.button(shown.picks, {
        text: "Not yet",
        onClick: () => {
          say("Not yet.");
          orb.setOpen(true);
        }
      });
    }
  });
  let box = null;
  if (import_helenite5.ui.floatingBox)
    import_helenite5.ui.button(controls, {
      text: "Floating box",
      onClick: () => {
        if (box) return box.restore();
        box = import_helenite5.ui.floatingBox(host, { title: "New note", icon: "notebook-pen", onClose: () => box = null });
        import_helenite5.ui.composer(box.body, { layout: "card", submitIcon: "arrow-up", placeholder: "Write while you look at the page", onSubmit: () => box?.close() });
        box.restore();
      }
    });
  return () => {
    box?.close();
    orb.destroy();
  };
}

// src/pages/dialogs.ts
function drawDialogs(el, plugin, host) {
  const { app } = plugin;
  const modals = import_helenite6.ui.toolbar(import_helenite6.ui.settings.section(el, "Modals"), { label: "Modals" });
  import_helenite6.ui.button(modals, {
    text: "Confirm",
    onClick: () => void import_helenite6.ui.confirm(app, { title: "Discard changes", message: "Discard the changes to this item?", action: "Discard", danger: true })
  });
  import_helenite6.ui.button(modals, { text: "Prompt", onClick: () => void import_helenite6.ui.prompt(app, { title: "Rename item", label: "Name", value: "Reading list", action: "Rename" }) });
  import_helenite6.ui.button(modals, {
    text: "Choose",
    onClick: () => void import_helenite6.ui.choose(app, {
      title: "Pick a template",
      options: [{ value: "blank", text: "Blank", detail: "An empty note", icon: "file" }, { value: "daily", text: "Daily note", detail: "Headings for the day", icon: "calendar" }]
    })
  });
  import_helenite6.ui.button(modals, {
    text: "Form",
    onClick: () => void import_helenite6.ui.form(app, {
      title: "Import items",
      action: "Import",
      message: "Copies the items from a folder into this list.",
      fields: [
        { id: "path", kind: "text", label: "Folder", placeholder: "Notes/Lists" },
        { id: "kind", kind: "select", label: "Kind", options: [{ value: "note", label: "Note" }, { value: "link", label: "Link" }] },
        { id: "when", kind: "choice", label: "When", value: "now", options: [{ value: "now", label: "Now" }, { value: "later", label: "Tonight" }] },
        { id: "parts", kind: "multi", label: "Include", value: ["tags"], options: [{ value: "tags", label: "Tags" }, { value: "links", label: "Links" }] },
        { id: "open", kind: "checkbox", label: "Open when done", value: true }
      ]
    })
  });
  import_helenite6.ui.button(modals, {
    text: "Dialog",
    onClick: () => void import_helenite6.ui.dialog(app, {
      title: "Export items",
      icon: "download",
      render: (body) => void import_helenite6.ui.keyValue(body, [{ key: "Items", value: String(plugin.data.items.length) }, { key: "Format", value: "Markdown" }]),
      actions: [{ text: "Export", variant: "primary", onClick: (ctx) => ctx.close("exported") }]
    })
  });
  const items = () => [
    { title: "Rename", icon: "pencil", onClick: () => void import_helenite6.ui.notice("Rename") },
    { title: "Pinned", checked: true, onClick: () => {
    } },
    "separator",
    { title: "Delete", icon: "trash-2", danger: true, onClick: () => void import_helenite6.ui.notice("Delete") }
  ];
  const floating = import_helenite6.ui.toolbar(import_helenite6.ui.settings.section(el, "Popovers and menus"), { label: "Popovers and menus" });
  const anchor = import_helenite6.ui.button(floating, {
    text: "Popover",
    onClick: () => {
      const pop = import_helenite6.ui.popover(anchor.el, { title: "Quick note", icon: "message-circle", quote: "The text it is about." });
      import_helenite6.ui.textInput(pop.body, { placeholder: "Add a note", label: "Note" });
      import_helenite6.ui.button(pop.footer, { text: "Save", variant: "primary", onClick: () => pop.close() });
    }
  });
  const opener = import_helenite6.ui.button(floating, {
    text: "Menu",
    onClick: () => {
      const { left, bottom } = opener.el.getBoundingClientRect();
      import_helenite6.ui.menu(items(), { x: left, y: bottom }, { doc: opener.el.ownerDocument });
    }
  });
  import_helenite6.ui.menuButton(floating, { text: "Add to\u2026", items });
  import_helenite6.ui.moreButton(floating, items);
  import_helenite6.ui.splitButton(floating, { text: "Share", label: "More ways to share", items: items(), onClick: () => void import_helenite6.ui.notice("Shared") });
  const notices = import_helenite6.ui.toolbar(import_helenite6.ui.settings.section(el, "Notices"), { label: "Notices" });
  for (const kind of ["info", "success", "error"]) {
    import_helenite6.ui.button(notices, { text: kind, onClick: () => void import_helenite6.ui.notice(`This is a ${kind} notice.`, { kind }) });
  }
  import_helenite6.ui.button(notices, {
    text: "With an action",
    onClick: () => void import_helenite6.ui.notice("2 items need review.", { action: { text: "Review", onClick: () => void import_helenite6.ui.notice("Reviewing.") } })
  });
  const leave = drawFloating(el, plugin, host);
  const actions = import_helenite6.ui.toolbar(import_helenite6.ui.settings.section(el, "Standard actions"), { label: "Standard actions" });
  for (const id of Object.keys(import_helenite6.ui.STANDARD_ACTIONS)) {
    import_helenite6.ui.action(actions, id, { app, subject: "Example", onClick: () => void import_helenite6.ui.notice(import_helenite6.ui.STANDARD_ACTIONS[id].label) });
  }
  return leave;
}

// src/pages/inputs.ts
var import_helenite7 = require("helenite");
function drawInputs(el, app) {
  const buttons = import_helenite7.ui.toolbar(import_helenite7.ui.settings.section(el, "Buttons"), { label: "Button variants" });
  import_helenite7.ui.button(buttons, { text: "Default" });
  import_helenite7.ui.button(buttons, { text: "Primary", variant: "primary" });
  import_helenite7.ui.button(buttons, { text: "Danger", variant: "danger" });
  import_helenite7.ui.button(buttons, { text: "Link", variant: "link" });
  import_helenite7.ui.button(buttons, { variant: "icon", icon: "settings", label: "Configure" });
  import_helenite7.ui.button(buttons, { text: "Pressed", pressed: true });
  import_helenite7.ui.button(buttons, { text: "Disabled", disabled: true });
  const fields = import_helenite7.ui.settings.section(el, "Fields");
  const name = import_helenite7.ui.field(fields, { label: "Name", hint: "Shown in the lists.", fill: true });
  import_helenite7.ui.textInput(name.control, { value: "Reading list", onInput: (v) => name.setError(v.trim() ? null : "Enter a name.") });
  const key = import_helenite7.ui.field(fields, { label: "API key", fill: true });
  import_helenite7.ui.textInput(key.control, { secret: true, placeholder: "Paste the key" });
  const note = import_helenite7.ui.field(fields, { label: "Description", fill: true });
  import_helenite7.ui.textInput(note.control, { multiline: true, rows: 3, placeholder: "What the item is for" });
  import_helenite7.ui.textInput(import_helenite7.ui.field(fields, { label: "Due", inline: true }).control, { type: "date", value: "2026-03-05" });
  import_helenite7.ui.textInput(import_helenite7.ui.field(fields, { label: "Billing month", inline: true }).control, { type: "month", value: "2026-03" });
  const invalid = import_helenite7.ui.field(fields, { label: "Limit", inline: true });
  import_helenite7.ui.textInput(invalid.control, { type: "number", value: "0" });
  invalid.setError("Enter a number above 0.");
  const kind = import_helenite7.ui.field(fields, { label: "Kind", inline: true });
  const kinds = import_helenite7.ui.dropdown(kind.control, {
    options: [{ value: "note", text: "Note" }, { value: "link", text: "Link" }],
    value: "note",
    once: true,
    onChange: (_kind, forOnce) => import_helenite7.ui.once.mark(kinds.el, "Kind", forOnce === true)
  });
  const switches = import_helenite7.ui.settings.section(el, "Switches and sliders");
  const toggles = import_helenite7.ui.toolbar(switches, { label: "Switches" });
  import_helenite7.ui.toggle(toggles, { value: true, label: "Show finished items" });
  import_helenite7.ui.toggle(toggles, { value: false, label: "Sync items", disabled: true });
  import_helenite7.ui.slider(import_helenite7.ui.field(switches, { label: "Items per page", inline: true }).control, { min: 10, max: 50, step: 5, value: 25, label: "Items per page", onChange: () => {
  } });
  const lists = import_helenite7.ui.settings.section(el, "Lists to pick from");
  import_helenite7.ui.checkList(import_helenite7.ui.field(lists, { label: "Show kinds", fill: true }).control, {
    options: [
      { value: "note", text: "Notes", detail: "Markdown files in this project" },
      { value: "link", text: "Links" },
      { value: "file", text: "Files", detail: "Not supported yet", disabled: true }
    ],
    value: ["note", "link"]
  });
  import_helenite7.ui.choiceList(import_helenite7.ui.field(lists, { label: "Open items in", fill: true }).control, {
    indicator: "radio",
    options: [
      { value: "tab", text: "A new tab", detail: "Keeps this view open", icon: "plus-square", tag: "Default", key: "1" },
      { value: "split", text: "A split", icon: "columns-2", key: "2" },
      { value: "window", text: "A new window", icon: "app-window", key: "3", disabled: true }
    ],
    value: "tab",
    onChange: () => {
    }
  });
  const grids = import_helenite7.ui.settings.section(el, "Icon and colour grids");
  import_helenite7.ui.pickerGrid(import_helenite7.ui.field(grids, { label: "Icon", fill: true }).control, {
    options: ["folder", "star", "book", "music", "code"].map((name2) => ({ value: name2, label: name2, icon: name2 })),
    value: "folder",
    onChange: () => {
    }
  });
  import_helenite7.ui.pickerGrid(import_helenite7.ui.field(grids, { label: "Colour", fill: true }).control, {
    options: ["red", "orange", "green", "blue", "purple"].map((name2) => ({ value: name2, label: name2, color: `var(--color-${name2})` })),
    value: "blue",
    onChange: () => {
    }
  });
  const compose = import_helenite7.ui.settings.section(el, "Composer");
  import_helenite7.ui.composer(compose, {
    placeholder: "Add a comment",
    hint: "Enter sends, Shift+Enter starts a new line.",
    onAttach: () => [{ name: "notes.md" }],
    onSubmit: (text) => void import_helenite7.ui.notice(`Sent: ${text}`)
  });
  const markdown = import_helenite7.ui.field(import_helenite7.ui.settings.section(el, "Markdown"), { label: "Notes", hint: "Markdown works.", fill: true });
  const notes = import_helenite7.ui.markdownField(app, markdown.control, { value: "Read the **first** chapter.\n\n- [ ] take notes", rows: 3 });
  return () => notes.destroy();
}

// src/pages/items.ts
var import_helenite8 = require("helenite");
function drawItems(el, plugin, filter) {
  const bar = import_helenite8.ui.toolbar(el, { label: "Item filters" });
  import_helenite8.ui.searchInput(bar, {
    placeholder: "Search items",
    value: filter.query,
    onSearch: (q) => {
      filter.query = q;
      draw();
    }
  });
  import_helenite8.ui.dropdown(bar, {
    label: "Kind",
    compact: true,
    value: filter.kind,
    options: [{ value: "all", text: "All kinds" }, { value: "note", text: "Notes" }, { value: "link", text: "Links" }],
    onChange: (kind) => {
      filter.kind = kind;
      draw();
    }
  });
  import_helenite8.ui.segmented(bar, {
    label: "View:",
    value: filter.layout,
    options: [{ value: "list", text: "List" }, { value: "table", text: "Table" }],
    onChange: (layout) => {
      filter.layout = layout;
      draw();
    }
  });
  import_helenite8.ui.button(bar, { text: "Add item", variant: "primary", onClick: () => void plugin.addItem() }).el.classList.add("hel-toolbar-end");
  const list = el.createDiv();
  const draw = () => {
    list.empty();
    const q = filter.query.toLowerCase();
    const items = plugin.data.items.filter((i) => i.name.toLowerCase().includes(q) && (filter.kind === "all" || i.kind === filter.kind));
    if (!items.length) {
      import_helenite8.ui.emptyState(list, plugin.data.items.length ? "No items match." : "No items yet.");
      return;
    }
    if (filter.layout === "table") itemTable(list, plugin, items);
    else drawGroups(list, plugin, items);
  };
  draw();
}
function drawGroups(el, plugin, items) {
  const detailed = plugin.data.density === "detailed";
  for (const status of STATUSES) {
    const rows = items.filter((i) => i.status === status.id);
    if (!rows.length) continue;
    const group = import_helenite8.ui.listGroup(el, { title: status.text, count: rows.length });
    for (const item of rows) {
      import_helenite8.ui.listRow(group.body, {
        title: item.name,
        dot: { tone: statusOf(item).tone, label: statusOf(item).text },
        tag: item.pinned ? "Pinned" : void 0,
        meta: item.kind,
        // The detailed density adds a second line and a line of chips.
        sub: detailed ? `${statusOf(item).text} \xB7 added from the sample` : void 0,
        chips: detailed && item.pinned ? [{ text: "pinned", tone: "accent" }, item.kind] : void 0,
        actions: [{ icon: "pencil", label: "Rename", id: "rename", onClick: () => void plugin.rename(item) }],
        onClick: () => void openItem(plugin, item),
        menu: () => itemMenu(plugin, item)
      });
    }
  }
}

// src/pages/status.ts
var import_helenite9 = require("helenite");
var TONES = ["default", "accent", "success", "warning", "danger"];
function drawStatus(el) {
  import_helenite9.ui.hero(import_helenite9.ui.settings.section(el, "Hero"), {
    title: "Plan your garden",
    lead: "Beds, seeds and a calendar, from your notes.",
    actions: [{ text: "Get started", variant: "primary", onClick: () => void import_helenite9.ui.notice("Get started") }, { text: "See pricing", onClick: () => void import_helenite9.ui.notice("See pricing") }]
  });
  const callouts = import_helenite9.ui.settings.section(el, "Callouts");
  import_helenite9.ui.callout(callouts, { tone: "info", text: "Items are saved in this project." });
  import_helenite9.ui.callout(callouts, { tone: "accent", text: "2 items are waiting for you.", action: { text: "Review", onClick: () => void import_helenite9.ui.notice("Nothing to review.") } });
  import_helenite9.ui.callout(callouts, { tone: "success", text: "Everything is up to date." });
  import_helenite9.ui.callout(callouts, { tone: "warning", text: "This link has not been checked for a month." });
  import_helenite9.ui.callout(callouts, { tone: "danger", text: "Could not reach the server." });
  import_helenite9.ui.callout(callouts, { tone: "accent", solid: true, text: "An agent is waiting on you." });
  const labels = import_helenite9.ui.settings.section(el, "Badges, dots, counts, chips, avatars, swatches and a QR code");
  const row = (name) => new import_helenite9.ui.settings.row(labels).setName(name).controlEl;
  import_helenite9.ui.settings.tip(new import_helenite9.ui.settings.row(labels).setName("Row with a tip").setDesc("Only the short line shows.").nameEl, "Long detail goes in this info icon.");
  const badges = row("Badges");
  for (const tone of TONES) import_helenite9.ui.badge(badges, tone, tone);
  const dots = row("Status dots");
  for (const tone of TONES) import_helenite9.ui.statusDot(dots, tone, tone);
  import_helenite9.ui.statusDot(dots, "warning", "Waiting for you", { pulse: true });
  const words = row("Status text");
  for (const tone of TONES) import_helenite9.ui.statusText(words, tone, tone);
  const counts = row("Counts");
  import_helenite9.ui.countBadge(counts, 3, { label: "unread" });
  import_helenite9.ui.countBadge(counts, 12, { label: "waiting", tone: "danger", icon: "circle-help" });
  const chips = row("Chips");
  import_helenite9.ui.chip(chips, "project");
  import_helenite9.ui.chip(chips, "draft", { tone: "accent", onRemove: () => {
  } });
  import_helenite9.ui.chip(chips, "broken", { tone: "danger" });
  const people = row("Avatars");
  for (const size of ["small", "medium", "large"]) import_helenite9.ui.avatar(people, { text: "Ada Lovelace", size });
  import_helenite9.ui.avatar(people, { text: "+3" });
  const values = row("Swatches");
  import_helenite9.ui.swatch(values, { kind: "color", value: "var(--interactive-accent)", label: "--interactive-accent" });
  import_helenite9.ui.swatch(values, { kind: "radius", value: "var(--radius-m)", label: "--radius-m" });
  import_helenite9.ui.swatch(values, { kind: "shadow", value: "var(--shadow-s)", label: "--shadow-s" });
  import_helenite9.ui.swatch(values, { kind: "size", value: "var(--size-4-6)", label: "--size-4-6" });
  import_helenite9.ui.swatch(values, { kind: "font-family", value: "var(--font-monospace)", label: "--font-monospace" });
  if (import_helenite9.ui.qrCode) import_helenite9.ui.qrCode(row("QR code"), { text: "https://helenite.app", label: "Open helenite.app on your phone" });
  const readings = import_helenite9.ui.settings.section(el, "Meters");
  const inline = (name) => new import_helenite9.ui.settings.row(readings).setName(name).controlEl;
  import_helenite9.ui.meter(inline("Inline"), { label: "Storage", value: 30, text: "30%", tone: "success" });
  import_helenite9.ui.meter(inline("Inline, nearly full"), { label: "Quota", value: 75, text: "75%", tone: "warning" });
  import_helenite9.ui.meter(readings, { layout: "stacked", label: "Monthly budget", value: 96, text: "$48 of $50", sub: "resets in 3 days", tone: "danger" });
  const added = [2, 5, 3, 0, 6, 8, 4, 7, 1, 9].map((value, i) => ({ day: `Nov ${i + 12}`, value }));
  const chart = import_helenite9.ui.settings.section(el, "Bar chart");
  import_helenite9.ui.barChart(chart, {
    label: "Items added per day",
    buckets: added.map(({ day, value }) => ({ key: day, value, title: `${day}: ${count(value, "item")}` }))
  });
  const most = added.reduce((a, b) => b.value > a.value ? b : a);
  const total = added.reduce((sum, d) => sum + d.value, 0);
  import_helenite9.ui.statusText(chart, `${count(total, "item")} added; the most, ${most.value}, on ${most.day}.`);
  const waiting = import_helenite9.ui.settings.section(el, "Loading");
  import_helenite9.ui.loadingState(waiting, "Loading items\u2026");
  import_helenite9.ui.loadingState(waiting, "Importing", { progress: 0.4 });
  import_helenite9.ui.loadingLine().draw(waiting, "Reading items\u2026");
  import_helenite9.ui.emptyState(import_helenite9.ui.settings.section(el, "Empty state"), "No items yet.");
  import_helenite9.ui.errorState(import_helenite9.ui.settings.section(el, "Error state"), "Could not load the items.", () => void import_helenite9.ui.notice("Trying again."));
  const small = import_helenite9.ui.settings.section(el, "Inline states, for a settings list");
  import_helenite9.ui.emptyState(small, "No accounts yet.", { variant: "inline" });
  import_helenite9.ui.errorState(small, "Could not connect.", () => {
  }, { variant: "inline", retryLabel: "Reconnect" });
}

// src/view.ts
var VIEW_TYPE = "sample-design-system";
var PAGES = [
  { id: "items", text: "Items" },
  { id: "board", text: "Board" },
  { id: "inputs", text: "Inputs" },
  { id: "status", text: "Status" },
  { id: "cards", text: "Cards" },
  { id: "dialogs", text: "Dialogs" }
];
var SampleView = class extends import_obsidian2.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  plugin;
  page = "items";
  tabs = null;
  header = null;
  dragging = false;
  stale = false;
  /** Frees what the drawn page holds. */
  leavePage = () => {
  };
  /** Kept here so a redraw after a save does not lose the search or the layout. */
  filter = { query: "", kind: "all", layout: "list" };
  /** Which pane the view is in: the Board page is a list in a side panel or a narrow pane. */
  watch = null;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Design-system parts";
  }
  getIcon() {
    return "component";
  }
  async onOpen() {
    this.contentEl.empty();
    this.tabs = import_helenite10.ui.tabs(this.contentEl, {
      tabs: PAGES.map((p) => ({ ...p })),
      value: this.page,
      onSelect: (id) => {
        this.page = id;
        this.drawPage();
      }
    });
    this.watch = import_helenite10.ui.watchPane(this.contentEl, () => {
      this.dragging = false;
      if (this.page === "board") this.drawPage();
    });
    this.register(() => this.watch?.stop());
    this.register(() => this.leavePage());
    this.refresh();
  }
  /** Called after the tab is moved, among other resizes. */
  onResize() {
    this.watch?.refresh();
  }
  /** Redraws what shows the plugin's data, after a drag if one is under way. The Inputs and Dialogs pages hold what the user typed or opened, so they are left alone. */
  refresh() {
    if (this.dragging) {
      this.stale = true;
      return;
    }
    this.drawHeader();
    this.tabs?.setBadge("items", this.plugin.data.items.length);
    const keeps = this.page === "inputs" || this.page === "dialogs";
    if (!keeps || !this.tabs?.el.nextElementSibling) this.drawPage();
  }
  hold(dragging) {
    this.dragging = dragging;
    if (dragging || !this.stale) return;
    this.stale = false;
    this.refresh();
  }
  drawHeader() {
    this.header?.remove();
    this.header = import_helenite10.ui.paneHeader(this.contentEl, [
      { icon: "plus", label: "Add item", id: "add", onClick: () => void this.plugin.addItem() },
      // One line or two per row. The header is rebuilt on a change, so the icon follows.
      import_helenite10.ui.densityAction(this.plugin.data.density, (density) => {
        this.plugin.data.density = density;
        void this.plugin.save();
      })
    ]);
  }
  drawPage() {
    const el = this.contentEl;
    this.leavePage();
    this.leavePage = () => {
    };
    while (this.tabs?.el.nextSibling) this.tabs.el.nextSibling.remove();
    const compact = this.watch?.pane.compact ?? import_helenite10.ui.paneContext(el).compact;
    el.toggleClass("hel-board-page", this.page === "board" && !compact);
    if (this.page === "board" && !compact) return drawBoard(el, this.plugin, (dragging) => this.hold(dragging));
    const page = el.createDiv();
    page.addClass("hel-page");
    if (this.page === "board") drawBoardList(page, this.plugin);
    else if (this.page === "items") drawItems(page, this.plugin, this.filter);
    else if (this.page === "inputs") this.leavePage = drawInputs(page, this.app);
    else if (this.page === "status") drawStatus(page);
    else if (this.page === "cards") this.leavePage = drawCards(page);
    else this.leavePage = drawDialogs(page, this.plugin, this.containerEl);
  }
};

// src/main.ts
var SampleDesignSystemPlugin = class extends import_obsidian3.Plugin {
  data = readData(null);
  status = null;
  count = null;
  async onload() {
    this.data = readData(await this.loadData());
    this.registerView(VIEW_TYPE, (leaf) => new SampleView(leaf, this));
    this.addSettingTab(new SampleSettingTab(this.app, this));
    this.addRibbonIcon("plus", "Add item", () => void this.addItem());
    const ribbon = this.addRibbonIcon("component", "Show design-system parts", () => void this.openView());
    this.count = import_helenite11.ui.countBadge(ribbon, 0, { overlay: true, label: "open items" });
    this.status = import_helenite11.ui.statusText(this.addStatusBarItem(), "");
    this.addCommand({ id: "show-parts", name: "Show design-system parts", callback: () => void this.openView() });
    this.addCommand({ id: "add-item", name: "Add item", callback: () => void this.addItem() });
    this.showCounts();
  }
  /** Saves, then redraws everything that shows the items. */
  async save() {
    await this.saveData(this.data);
    this.showCounts();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      if (leaf.view instanceof SampleView) leaf.view.refresh();
    }
  }
  showCounts() {
    const open = this.data.items.filter((i) => i.status !== "done").length;
    this.count?.set(open);
    this.status?.setText(count(open, "open item"));
  }
  async openView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  /** The ribbon icon: a form modal, then a notice that echoes the values. */
  async addItem() {
    const values = await import_helenite11.ui.form(this.app, {
      title: "Add item",
      action: "Add",
      fields: [
        { id: "name", kind: "text", label: "Name", placeholder: "Item name" },
        { id: "kind", kind: "select", label: "Kind", value: "note", options: [{ value: "note", label: "Note" }, { value: "link", label: "Link" }] },
        { id: "pinned", kind: "checkbox", label: "Pin it", detail: "Marks it in the lists", value: false }
      ]
    });
    if (!values) return;
    const name = String(values.name).trim() || "Untitled";
    const pinned = values.pinned === true;
    this.data.items.push({ id: String(Date.now()), name, kind: values.kind, status: "todo", pinned });
    await this.save();
    import_helenite11.ui.notice(`Added ${name} (${values.kind}${pinned ? ", pinned" : ""})`, { kind: "success" });
  }
  async move(id, status, index) {
    const item = this.data.items.find((i) => i.id === id);
    if (!item) return;
    const rest = this.data.items.filter((i) => i !== item);
    item.status = status;
    const before = index === void 0 ? void 0 : rest.filter((i) => i.status === status)[index];
    rest.splice(before ? rest.indexOf(before) : rest.length, 0, item);
    this.data.items = rest;
    await this.save();
  }
  async rename(item) {
    const name = await import_helenite11.ui.prompt(this.app, {
      title: "Rename item",
      label: "Name",
      value: item.name,
      action: "Rename",
      validate: (v) => v.trim() ? null : "Enter a name."
    });
    if (name === null) return;
    item.name = name.trim();
    await this.save();
  }
  async remove(item) {
    this.data.items = this.data.items.filter((i) => i.id !== item.id);
    await this.save();
    import_helenite11.ui.notice(`Deleted ${item.name}`, { kind: "success" });
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG4gIC8qKiBXaGVyZSB0aGUgZmxvYXRpbmcgYnV0dG9uJ3MgdGFiIHN0YW5kcyBhbG9uZyB0aGUgZWRnZS4gKi9cbiAgdGFiQXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gICAgdGFiQXQ6IHMudGFiQXQsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgY29uc3QgbGluZXMgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1R3by1saW5lIHJvd3MnKVxuICAgICAgLnNldERlc2MoJ1Nob3cgZGV0YWlscyB1bmRlciBlYWNoIGl0ZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJykub25DaGFuZ2UoKG9uKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLmRlbnNpdHkgPSBvbiA/ICdkZXRhaWxlZCcgOiAnY29tcGFjdCc7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pKTtcbiAgICAvLyBOYW1lcyB0aGUgc2F2ZWQga2V5LCBzbyBhIHByb2plY3QgbWF5IHNldCB0aGlzIHJvdyBmb3IgaXRzZWxmLlxuICAgIHVpLnNldHRpbmdzLnNhdmVzKGxpbmVzLCBwbHVnaW4sICdkZW5zaXR5JywgJ2NvbXBhY3QnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1N5bmMnKVxuICAgICAgLnNldERlc2MoJ05vdCBhdmFpbGFibGUgaW4gdGhpcyBzYW1wbGUuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb24oJ29mZicsICdPZmYnKSlcbiAgICAgIC5zZXREaXNhYmxlZCh0cnVlKTtcblxuICAgIGNvbnN0IGFjY2VzcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBY2Nlc3MnLCB7IGRlc2M6ICdEZW1vIHZhbHVlczogbm90aGluZyBpcyBzaGFyZWQuJyB9KTtcbiAgICBjb25zdCBjYXJkID0gdWkuc2V0dGluZ3MuY2FyZChhY2Nlc3MsIHsgbmFtZTogJ0l0ZW0gc3luYycsIGRlc2M6ICdzYW1wbGUnLCBpY29uOiAncmVmcmVzaC1jdycsIHN0YXR1czogeyB0ZXh0OiAnTm90IGNvbm5lY3RlZCcsIHRvbmU6ICd3YXJuaW5nJyB9IH0pO1xuICAgIHVpLmFjdGlvbihjYXJkLmhlYWQuY29udHJvbEVsLCAncmVjb25uZWN0JywgeyBvbkNsaWNrOiAoKSA9PiBjYXJkLnNldFN0YXR1cyh7IHRleHQ6ICdDb25uZWN0ZWQnLCB0b25lOiAnc3VjY2VzcycgfSkgfSk7XG4gICAgdWkuc2V0dGluZ3MudmF1bHRTY29wZShjYXJkLmJvZHksIHtcbiAgICAgIHZhbHVlOiBwbHVnaW4uZGF0YS5zY29wZSxcbiAgICAgIHZhdWx0czogW3sgaWQ6ICd3b3JrJywgbmFtZTogJ1dvcmsnIH0sIHsgaWQ6ICdub3RlcycsIG5hbWU6ICdOb3RlcycgfSwgeyBpZDogJ29sZCcsIG5hbWU6ICdBcmNoaXZlJywgZGlzYWJsZWQ6ICdDbG9zZWQgcHJvamVjdCcgfV0sXG4gICAgICBjb25maXJtQWxsOiAoKSA9PiB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnQWxsb3cgYWxsIHByb2plY3RzJywgbWVzc2FnZTogJ0xldCBldmVyeSBwcm9qZWN0IHVzZSBpdGVtIHN5bmM/JywgYWN0aW9uOiAnQWxsb3cgYWxsJyB9KSxcbiAgICAgIG9uQ2hhbmdlOiAoc2NvcGUpID0+IHtcbiAgICAgICAgcGx1Z2luLmRhdGEuc2NvcGUgPSBzY29wZTtcbiAgICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyUHJvamVjdHModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Byb2plY3RzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2F2ZWQuJyB9KSk7XG4gIH1cblxuICAvKiogVGhlIHR3byBwYXJ0cyB0aGF0IHNheSB3aGljaCBwcm9qZWN0LiBgPy5gOiBhIEhlbGVuaXRlIGZyb20gYmVmb3JlIERlY2VtYmVyIDIwMjYgZG9lcyBub3QgaGF2ZSB0aGVtLiAqL1xuICBwcml2YXRlIHJlbmRlclByb2plY3RzKHJvd3M6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgZmlsdGVyID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyb3dzKS5zZXROYW1lKCdQcm9qZWN0IGZpbHRlcicpLnNldERlc2MoJ0ZpcnN0IGluIHRoZSBoZWFkZXIgb2YgYSBwYWdlIHRoYXQgaG9sZHMgbW9yZSB0aGFuIG9uZSBwcm9qZWN0LicpO1xuICAgIGNvbnN0IGRyYXdGaWx0ZXIgPSAodmFsdWU6ICd0aGlzJyB8ICdhbGwnKTogdm9pZCA9PiB7XG4gICAgICBmaWx0ZXIuY29udHJvbEVsLmVtcHR5KCk7XG4gICAgICB1aS5wcm9qZWN0RmlsdGVyPy4oZmlsdGVyLmNvbnRyb2xFbCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgdmFsdWUsIG9uQ2hhbmdlOiBkcmF3RmlsdGVyIH0pO1xuICAgIH07XG4gICAgZHJhd0ZpbHRlcigndGhpcycpO1xuXG4gICAgLy8gQSBwbHVnaW4ncyBvd24gc2V0dGluZ3MgbmVlZCBubyBjb2RlIGZvciB0aGlzOiB0YWcgdGhlaXIga2V5cyBpbiB0aGUgbWFuaWZlc3QncyBgaGVsZW5pdGUuc2V0dGluZ3NgLlxuICAgIGNvbnN0IHNvcnQgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpXG4gICAgICAuc2V0TmFtZSgnU29ydCBieScpXG4gICAgICAuc2V0RGVzYygnVGhlIGZvbGRlciBpY29uIHNldHMgdGhpcyByb3cgZm9yIG9uZSBwcm9qZWN0IG9ubHkuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKHsgbmFtZTogJ05hbWUnLCBkdWU6ICdEdWUgZGF0ZScgfSkpO1xuICAgIGNvbnN0IGhlcmUgPSB1aS5zZXR0aW5ncy5vbmx5SGVyZT8uKHNvcnQsIHsgcHJvamVjdDogJ0dhcmRlbicsIG9uOiB0cnVlLCBhbGw6ICdOYW1lJywgb25DaGFuZ2U6IChvbikgPT4gaGVyZT8udXBkYXRlKHsgb24sIGFsbDogJ05hbWUnIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJJdGVtcyhwYWdlOiBIVE1MRWxlbWVudCwgb25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBOb3RoaW5nIGVsc2UgcmVkcmF3cyB0aGUgdGFibGU6IGFmdGVyIGEgZGVsZXRlIGl0IHRha2VzIHRoZSBuZXcgcm93cywgYW5kIHRoZSBzdWItcGFnZSBzdGF5cyBvcGVuLlxuICAgIGNvbnN0IHRhYmxlID0gaXRlbVRhYmxlKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLnBsdWdpbi5kYXRhLml0ZW1zLCAoKSA9PiB7XG4gICAgICB0YWJsZS5zZXRSb3dzKHRoaXMucGx1Z2luLmRhdGEuaXRlbXMpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgbW9yZSB0aGFuIG9uZSBwYWdlIGRyYXdzIGZvciBhbiBpdGVtOiBpdHMgdGFibGUsIGl0cyBtZW51IGFuZCBpdHMgZGV0YWlscyBkaWFsb2cuXG5pbXBvcnQgeyB1aSwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuLyoqIGBvblJlbW92ZWRgIHJ1bnMgYWZ0ZXIgYSBkZWxldGUsIGZvciBhIHRhYmxlIHRoYXQgbm90aGluZyBlbHNlIHJlZHJhd3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRhYmxlKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIHJvd3M6IEl0ZW1bXSwgb25SZW1vdmVkPzogKCkgPT4gdm9pZCkge1xuICByZXR1cm4gdWkudGFibGU8SXRlbT4oZWwsIHtcbiAgICBjb2x1bW5zOiBbXG4gICAgICB7IGtleTogJ25hbWUnLCB0aXRsZTogJ05hbWUnLCBjZWxsOiAocikgPT4gci5uYW1lIH0sXG4gICAgICB7IGtleTogJ2tpbmQnLCB0aXRsZTogJ0tpbmQnLCBmaXQ6IHRydWUsIGNlbGw6IChyLCB0ZCkgPT4gdm9pZCB1aS5iYWRnZSh0ZCwgci5raW5kKSB9LFxuICAgICAgeyBrZXk6ICdzdGF0dXMnLCB0aXRsZTogJ1N0YXR1cycsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQodGQsIHN0YXR1c09mKHIpLnRleHQsIHN0YXR1c09mKHIpLnRvbmUpIH0sXG4gICAgXSxcbiAgICByb3dzLFxuICAgIGVtcHR5OiAnTm8gaXRlbXMgeWV0LicsXG4gICAgLy8gYGRlbGV0ZWAgYXNrcyBiZWZvcmUgaXQgcnVucywgbmFtaW5nIHRoZSBpdGVtLlxuICAgIGFjdGlvbnM6IChyLCBjZWxsKSA9PiB2b2lkIHVpLmFjdGlvbihjZWxsLCAnZGVsZXRlJywge1xuICAgICAgYXBwOiBwbHVnaW4uYXBwLCBzdWJqZWN0OiByLm5hbWUsXG4gICAgICBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5yZW1vdmUocik7XG4gICAgICAgIG9uUmVtb3ZlZD8uKCk7XG4gICAgICB9LFxuICAgIH0pLFxuICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1NZW51KHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdPcGVuJywgaWNvbjogJ3BhbmVsLXJpZ2h0LW9wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSkgfSxcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIC4uLlNUQVRVU0VTLm1hcCgocykgPT4gKHsgdGl0bGU6IHMudGV4dCwgY2hlY2tlZDogaXRlbS5zdGF0dXMgPT09IHMuaWQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgcy5pZCkgfSkpLFxuICAgICdzZXBhcmF0b3InLFxuICAgIHtcbiAgICAgIHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0ocGx1Z2luLmFwcCwge1xuICAgICAgICB0aXRsZTogYERlbGV0ZSAke2l0ZW0ubmFtZX1gLCBtZXNzYWdlOiBgRGVsZXRlICR7aXRlbS5uYW1lfT8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBwbHVnaW4ucmVtb3ZlKGl0ZW0pLFxuICAgICAgfSksXG4gICAgfSxcbiAgXTtcbn1cblxuLyoqIEEgZGlhbG9nIHdpdGggdGhlIGNvbnRlbnQgb24gdGhlIGxlZnQgYW5kIGl0cyBwcm9wZXJ0aWVzIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvcGVuSXRlbShwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbTogSXRlbSk6IFByb21pc2U8dW5rbm93bj4ge1xuICBsZXQgbmFtZSA9IGl0ZW0ubmFtZTtcbiAgcmV0dXJuIHVpLmRpYWxvZyhwbHVnaW4uYXBwLCB7XG4gICAgdGl0bGU6ICdFZGl0IGl0ZW0nLFxuICAgIHdpZHRoOiAnd2lkZScsXG4gICAgcmVuZGVyOiAoYm9keSwgY3R4KSA9PiB7XG4gICAgICBjb25zdCB7IG1haW4sIHNpZGUgfSA9IGN0eC5zaWRlUGFuZWwoKTtcbiAgICAgIHVpLnRleHRJbnB1dCh1aS5maWVsZChtYWluLCB7IGxhYmVsOiAnTmFtZScsIGZpbGw6IHRydWUgfSkuY29udHJvbCwgeyB2YWx1ZTogbmFtZSwgb25JbnB1dDogKHYpID0+IChuYW1lID0gdikgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgICAgIHsga2V5OiAnS2luZCcsIHZhbHVlOiBpdGVtLmtpbmQgfSxcbiAgICAgICAgeyBrZXk6ICdTdGF0dXMnLCB2YWx1ZTogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB7IGtleTogJ1Bpbm5lZCcsIHZhbHVlOiBpdGVtLnBpbm5lZCA/ICdZZXMnIDogJ05vJyB9LFxuICAgICAgXSk7XG4gICAgfSxcbiAgICBhY3Rpb25zOiBbe1xuICAgICAgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jIChjdHgpID0+IHtcbiAgICAgICAgaWYgKCFuYW1lLnRyaW0oKSkgdGhyb3cgbmV3IEVycm9yKCdFbnRlciBhIG5hbWUuJyk7XG4gICAgICAgIGl0ZW0ubmFtZSA9IG5hbWUudHJpbSgpO1xuICAgICAgICBhd2FpdCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgICBjdHguY2xvc2UobnVsbCk7XG4gICAgICB9LFxuICAgIH1dLFxuICB9KTtcbn1cbiIsICIvLyBUaGUgXCJEZXNpZ24tc3lzdGVtIHBhcnRzXCIgdGFiOiBhIHBhbmUgaGVhZGVyLCB0YWJzLCBhbmQgb25lIHBhZ2UgcGVyIHRhYi5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBQYW5lV2F0Y2gsIHR5cGUgVGFic0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgZHJhd0JvYXJkLCBkcmF3Qm9hcmRMaXN0IH0gZnJvbSAnLi9wYWdlcy9ib2FyZCc7XG5pbXBvcnQgeyBkcmF3Q2FyZHMgfSBmcm9tICcuL3BhZ2VzL2NhcmRzJztcbmltcG9ydCB7IGRyYXdEaWFsb2dzIH0gZnJvbSAnLi9wYWdlcy9kaWFsb2dzJztcbmltcG9ydCB7IGRyYXdJbnB1dHMgfSBmcm9tICcuL3BhZ2VzL2lucHV0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbXMsIHR5cGUgSXRlbUZpbHRlciB9IGZyb20gJy4vcGFnZXMvaXRlbXMnO1xuaW1wb3J0IHsgZHJhd1N0YXR1cyB9IGZyb20gJy4vcGFnZXMvc3RhdHVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzYW1wbGUtZGVzaWduLXN5c3RlbSc7XG5cbmV4cG9ydCBjb25zdCBQQUdFUyA9IFtcbiAgeyBpZDogJ2l0ZW1zJywgdGV4dDogJ0l0ZW1zJyB9LFxuICB7IGlkOiAnYm9hcmQnLCB0ZXh0OiAnQm9hcmQnIH0sXG4gIHsgaWQ6ICdpbnB1dHMnLCB0ZXh0OiAnSW5wdXRzJyB9LFxuICB7IGlkOiAnc3RhdHVzJywgdGV4dDogJ1N0YXR1cycgfSxcbiAgeyBpZDogJ2NhcmRzJywgdGV4dDogJ0NhcmRzJyB9LFxuICB7IGlkOiAnZGlhbG9ncycsIHRleHQ6ICdEaWFsb2dzJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFnZUlkID0gKHR5cGVvZiBQQUdFUylbbnVtYmVyXVsnaWQnXTtcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHBhZ2U6IFBhZ2VJZCA9ICdpdGVtcyc7XG4gIHByaXZhdGUgdGFiczogVGFic0hhbmRsZTxQYWdlSWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhbGUgPSBmYWxzZTtcbiAgLyoqIEZyZWVzIHdoYXQgdGhlIGRyYXduIHBhZ2UgaG9sZHMuICovXG4gIHByaXZhdGUgbGVhdmVQYWdlID0gKCkgPT4ge307XG4gIC8qKiBLZXB0IGhlcmUgc28gYSByZWRyYXcgYWZ0ZXIgYSBzYXZlIGRvZXMgbm90IGxvc2UgdGhlIHNlYXJjaCBvciB0aGUgbGF5b3V0LiAqL1xuICBwcml2YXRlIGZpbHRlcjogSXRlbUZpbHRlciA9IHsgcXVlcnk6ICcnLCBraW5kOiAnYWxsJywgbGF5b3V0OiAnbGlzdCcgfTtcbiAgLyoqIFdoaWNoIHBhbmUgdGhlIHZpZXcgaXMgaW46IHRoZSBCb2FyZCBwYWdlIGlzIGEgbGlzdCBpbiBhIHNpZGUgcGFuZWwgb3IgYSBuYXJyb3cgcGFuZS4gKi9cbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0Rlc2lnbi1zeXN0ZW0gcGFydHMnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29tcG9uZW50JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMudGFicyA9IHVpLnRhYnM8UGFnZUlkPih0aGlzLmNvbnRlbnRFbCwge1xuICAgICAgdGFiczogUEFHRVMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucGFnZSA9IGlkO1xuICAgICAgICB0aGlzLmRyYXdQYWdlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIC8vIE9ubHkgdGhlIHBhZ2UgdGhhdCBoYXMgYSBzZWNvbmQgZGVzaWduIGlzIHJlZHJhd24sIHNvIHdoYXQgd2FzIHR5cGVkIG9uIGFub3RoZXIgcGFnZSBzdGF5cy5cbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSB0aGlzLmRyYXdQYWdlKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLndhdGNoPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5sZWF2ZVBhZ2UoKSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogQ2FsbGVkIGFmdGVyIHRoZSB0YWIgaXMgbW92ZWQsIGFtb25nIG90aGVyIHJlc2l6ZXMuICovXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoYXQgc2hvd3MgdGhlIHBsdWdpbidzIGRhdGEsIGFmdGVyIGEgZHJhZyBpZiBvbmUgaXMgdW5kZXIgd2F5LiBUaGUgSW5wdXRzIGFuZCBEaWFsb2dzIHBhZ2VzIGhvbGQgd2hhdCB0aGUgdXNlciB0eXBlZCBvciBvcGVuZWQsIHNvIHRoZXkgYXJlIGxlZnQgYWxvbmUuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmcpIHtcbiAgICAgIHRoaXMuc3RhbGUgPSB0cnVlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRyYXdIZWFkZXIoKTtcbiAgICB0aGlzLnRhYnM/LnNldEJhZGdlKCdpdGVtcycsIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKTtcbiAgICAvLyBSaWdodCBhZnRlciBvcGVuaW5nIHRoZXJlIGlzIG5vIHBhZ2UgeWV0LlxuICAgIGNvbnN0IGtlZXBzID0gdGhpcy5wYWdlID09PSAnaW5wdXRzJyB8fCB0aGlzLnBhZ2UgPT09ICdkaWFsb2dzJztcbiAgICBpZiAoIWtlZXBzIHx8ICF0aGlzLnRhYnM/LmVsLm5leHRFbGVtZW50U2libGluZykgdGhpcy5kcmF3UGFnZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBob2xkKGRyYWdnaW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZyA9IGRyYWdnaW5nO1xuICAgIGlmIChkcmFnZ2luZyB8fCAhdGhpcy5zdGFsZSkgcmV0dXJuO1xuICAgIHRoaXMuc3RhbGUgPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmhlYWRlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5oZWFkZXIgPSB1aS5wYW5lSGVhZGVyKHRoaXMuY29udGVudEVsLCBbXG4gICAgICB7IGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgaXRlbScsIGlkOiAnYWRkJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnBsdWdpbi5hZGRJdGVtKCkgfSxcbiAgICAgIC8vIE9uZSBsaW5lIG9yIHR3byBwZXIgcm93LiBUaGUgaGVhZGVyIGlzIHJlYnVpbHQgb24gYSBjaGFuZ2UsIHNvIHRoZSBpY29uIGZvbGxvd3MuXG4gICAgICB1aS5kZW5zaXR5QWN0aW9uKHRoaXMucGx1Z2luLmRhdGEuZGVuc2l0eSwgKGRlbnNpdHkpID0+IHtcbiAgICAgICAgdGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5ID0gZGVuc2l0eTtcbiAgICAgICAgdm9pZCB0aGlzLnBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICB0aGlzLmxlYXZlUGFnZSgpO1xuICAgIHRoaXMubGVhdmVQYWdlID0gKCkgPT4ge307XG4gICAgd2hpbGUgKHRoaXMudGFicz8uZWwubmV4dFNpYmxpbmcpIHRoaXMudGFicy5lbC5uZXh0U2libGluZy5yZW1vdmUoKTtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHVpLnBhbmVDb250ZXh0KGVsKS5jb21wYWN0O1xuICAgIC8vIEEgYm9hcmQgZmlsbHMgaXRzIHBhbmU6IHRoZSBjbGFzcyBnb2VzIG9uIHRoZSBib2FyZCdzIGNvbnRhaW5lciwgYW5kIHRoZSBib2FyZCBpcyBkcmF3biBzdHJhaWdodCBpbnRvIGl0LlxuICAgIGVsLnRvZ2dsZUNsYXNzKCdoZWwtYm9hcmQtcGFnZScsIHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCk7XG4gICAgaWYgKHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCkgcmV0dXJuIGRyYXdCb2FyZChlbCwgdGhpcy5wbHVnaW4sIChkcmFnZ2luZykgPT4gdGhpcy5ob2xkKGRyYWdnaW5nKSk7XG4gICAgY29uc3QgcGFnZSA9IGVsLmNyZWF0ZURpdigpO1xuICAgIC8vIFRoZSBwYWdlJ3MgcGFkZGluZyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gaXRzIGNhcmRzIGFuZCBzdGF0ZXMuXG4gICAgcGFnZS5hZGRDbGFzcygnaGVsLXBhZ2UnKTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSBkcmF3Qm9hcmRMaXN0KHBhZ2UsIHRoaXMucGx1Z2luKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpdGVtcycpIGRyYXdJdGVtcyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5maWx0ZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2lucHV0cycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0lucHV0cyhwYWdlLCB0aGlzLmFwcCk7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc3RhdHVzJykgZHJhd1N0YXR1cyhwYWdlKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdjYXJkcycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0NhcmRzKHBhZ2UpO1xuICAgIGVsc2UgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3RGlhbG9ncyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5jb250YWluZXJFbCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbXMgYXMgYSBib2FyZDogZHJhZyBhIGNhcmQgYmV0d2VlbiBsYW5lcywgb3IgdXNlIGl0cyBtZW51IChkcmFnZ2luZyBoYXMgbm8ga2V5Ym9hcmQgZXF1aXZhbGVudCkuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFRoZSBib2FyZCB3aGVyZSBpdCBkb2VzIG5vdCBmaXQgKGEgc2lkZSBwYW5lbCwgYSBuYXJyb3cgcGFuZSk6IG9uZSBsaW5lIHBlciBpdGVtLCBncm91cGVkIGJ5IGxhbmUuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkTGlzdChlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKTogdm9pZCB7XG4gIHVpLmJ1dHRvbih1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnQm9hcmQnIH0pLCB7IHRleHQ6ICdBZGQgaXRlbScsIGljb246ICdwbHVzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogaXRlbS5uYW1lLCBtZXRhOiBpdGVtLmtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSwgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSB9KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIGBob2xkYCBzdG9wcyByZWRyYXdzIHdoaWxlIGEgY2FyZCBpcyBkcmFnZ2VkOiBhIHJlZHJhdyB3b3VsZCB0YWtlIHRoZSBjYXJkIGF3YXkuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvbGQ6IChkcmFnZ2luZzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBib2FyZCA9IHVpLmJvYXJkKGVsLCB7XG4gICAgbGFiZWw6ICdJdGVtcycsXG4gICAgb25EcmFnU3RhcnQ6ICgpID0+IGhvbGQodHJ1ZSksXG4gICAgb25EcmFnRW5kOiAoKSA9PiBob2xkKGZhbHNlKSxcbiAgICBvbkRyb3A6IChpZCwgbGFuZSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IHN0YXR1cyA9IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGxhbmUpO1xuICAgICAgaWYgKHN0YXR1cykgdm9pZCBwbHVnaW4ubW92ZShpZCwgc3RhdHVzLmlkLCBpbmRleCk7XG4gICAgfSxcbiAgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGxhbmUgPSBib2FyZC5sYW5lKHsgaWQ6IHN0YXR1cy5pZCwgbGFiZWw6IHN0YXR1cy50ZXh0LCB0aXRsZTogc3RhdHVzLnRleHQsIG9uVGl0bGVDbGljazogKCkgPT4gdWkubm90aWNlKGAke2l0ZW1zLmxlbmd0aH0gaW4gJHtzdGF0dXMudGV4dH1gKSB9KTtcbiAgICB1aS5iYWRnZShsYW5lLmhlYWQsIFN0cmluZyhpdGVtcy5sZW5ndGgpLCBzdGF0dXMudG9uZSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUobGFuZS5saXN0LCAnTm8gaXRlbXMnLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgY2FyZCA9IGxhbmUuY2FyZCh7XG4gICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICBsYWJlbDogaXRlbS5uYW1lLFxuICAgICAgICBvbk9wZW46ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgY2hlY2s6IHsgY2hlY2tlZDogc3RhdHVzLmlkID09PSAnZG9uZScsIGxhYmVsOiBgRG9uZTogJHtpdGVtLm5hbWV9YCwgb25Ub2dnbGU6IChkb25lKSA9PiB2b2lkIHBsdWdpbi5tb3ZlKGl0ZW0uaWQsIGRvbmUgPyAnZG9uZScgOiAndG9kbycsIDApIH0sXG4gICAgICB9KTtcbiAgICAgIGNhcmQuY29udGVudC5zZXRUZXh0KGl0ZW0ubmFtZSk7XG4gICAgICB1aS5tb3JlQnV0dG9uKGNhcmQuYWN0aW9ucywgKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSk7XG4gICAgICB1aS5iYWRnZShjYXJkLm1ldGEsIGl0ZW0ua2luZCk7XG4gICAgICBpZiAoaXRlbS5waW5uZWQpIHVpLmNoaXAoY2FyZC5tZXRhLCAnUGlubmVkJywgeyB0b25lOiAnYWNjZW50JyB9KTtcbiAgICB9XG4gICAgaWYgKHN0YXR1cy5pZCA9PT0gJ3RvZG8nKSB1aS5idXR0b24obGFuZS5mb290ZXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAnbGluaycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgZ3JvdXAgY29udGVudDogY2FyZHMsIGRpc2Nsb3N1cmUgY2FyZHMsIGtleS12YWx1ZSBsaXN0cywgY29kZSBibG9ja3MsIGNoYW5nZWQgbGluZXMsIGNvbW1lbnQgdGhyZWFkcywgYW5kIHRoZSBwYXJ0cyBmb3Jcbi8vIGNvbGxlY3Rpb25zIHdpdGggYXJ0d29yayBhbmQgZmlndXJlcyAobWVkaWEgY2FyZHMsIHJhdGluZ3MsIHN0YXQgdGlsZXMsIGhlYWRpbmdzLCBhIG1vbnRoIGdyaWQpLCBhbmQgdGhlIHBhcnRzIHRoYXRcbi8vIGNoYW5nZSB0aGUgbGF5b3V0IGFzIHRoZSBwYW5lbCBpcyByZXNpemVkLlxuaW1wb3J0IHsgdWksIHR5cGUgRHJhd2VySGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlOiB0aGUgbGF5b3V0cyB3YXRjaGluZyBpdHMgd2lkdGguICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NhcmRzKGVsOiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBjYXJkID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCcpLCB7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gIHVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XG4gIHVpLmJ1dHRvbihjYXJkLmZvb3RlciwgeyB0ZXh0OiAnT3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdPcGVuZWQgUmVhZGluZyBsaXN0JykgfSk7XG5cbiAgY29uc3Qgd2FybmluZyA9IHVpLmNhcmQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBuZWVkcyBhdHRlbnRpb24nKSwgeyB0aXRsZTogJ1doaWNoIGZvbGRlcj8nLCBpY29uOiAnY2lyY2xlLWhlbHAnLCB0b25lOiAnd2FybmluZycsIGF0dGVudGlvbjogdHJ1ZSB9KTtcbiAgdWkuY2hvaWNlTGlzdCh3YXJuaW5nLmJvZHksIHtcbiAgICBsYWJlbDogJ0ZvbGRlcicsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlcycsIHRleHQ6ICdOb3RlcycsIGtleTogJzEnIH0sIHsgdmFsdWU6ICdhcmNoaXZlJywgdGV4dDogJ0FyY2hpdmUnLCBrZXk6ICcyJyB9XSxcbiAgICBvbkNoYW5nZTogKHYpID0+IHZvaWQgdWkubm90aWNlKGBQaWNrZWQgJHt2fWApLFxuICB9KTtcblxuICAvLyBXaXRob3V0IGBvblRvZ2dsZWAgYSBkaXNjbG9zdXJlIGNhcmQgb3BlbnMgYW5kIGNsb3NlcyBpdHNlbGYuXG4gIGNvbnN0IG1vcmUgPSB1aS5kaXNjbG9zdXJlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEaXNjbG9zdXJlJyksIHsgdGl0bGU6ICdBYm91dCB0aGlzIGxpc3QnLCBzdW1tYXJ5OiAnTm90ZXMgYW5kIGxpbmtzJywgb3BlbjogdHJ1ZSB9KTtcbiAgdWkuYmFkZ2UobW9yZS5sZWFkLCAnMScsICdhY2NlbnQnKTtcbiAgdWkua2V5VmFsdWUobW9yZS5ib2R5LCBbXG4gICAgeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9LFxuICAgIHsga2V5OiAnS2luZHMnLCB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSwgaXNOZXc6IChrKSA9PiBrID09PSAnbGluaycgfSxcbiAgICB7IGtleTogJ1NlY3JldHMnLCB2YWx1ZTogW10sIGVtcHR5OiAnTm9uZScgfSxcbiAgXSk7XG5cbiAgLy8gT25seSBzaG93biBoZXJlOiBhIHBhZ2Ugb2YgeW91ciBvd24gb3BlbnMgdGhlIHN0ZXAsIGFuZCByZXBvcnRzIGl0IHRvIHRoZSB0YWIncyBoaXN0b3J5LlxuICB1aS5icmVhZGNydW1icyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQnJlYWRjcnVtYnMnKSwge1xuICAgIGl0ZW1zOiBbeyBpZDogJ2dhcmRlbicsIHRleHQ6ICdHYXJkZW4nIH0sIHsgaWQ6ICdiZWRzJywgdGV4dDogJ0JlZHMnIH0sIHsgaWQ6ICdyb3NlcycsIHRleHQ6ICdSb3NlcycgfV0sXG4gICAgb25TZWxlY3Q6IChpZCkgPT4gdWkubm90aWNlKGBPcGVuICR7aWR9YCksXG4gIH0pO1xuXG4gIC8vIEEgdGFibGUgb2YgY29udGVudHM6IGEgcGFuZWwgdGhhdCBmb2xkcyBmcm9tIGl0cyBoZWFkIGJlc2lkZSBhIHdpZGUgcGFnZSwgdGlja3MgYmVzaWRlIGEgbmFycm93IG9uZS5cbiAgY29uc3QgY29udGVudHMgPSB1aS50b2ModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RhYmxlIG9mIGNvbnRlbnRzJyksIHtcbiAgICBpdGVtczogW3sgaWQ6ICdjYXJkJywgdGV4dDogJ0NhcmQnIH0sIHsgaWQ6ICdkaXNjbG9zdXJlJywgdGV4dDogJ0Rpc2Nsb3N1cmUnLCBsZXZlbDogMiB9LCB7IGlkOiAnY29kZScsIHRleHQ6ICdDb2RlIGJsb2NrJyB9XSxcbiAgICBhY3RpdmU6ICdjYXJkJyxcbiAgICBvblNlbGVjdDogKGlkKSA9PiBjb250ZW50cy5zZXRBY3RpdmUoaWQpLFxuICB9KTtcblxuICBkcmF3UGVlayhlbCk7XG5cbiAgdWkuY29kZUJsb2NrKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2RlIGJsb2NrJyksIFwiY29uc3QgY2FyZCA9IHVpLmNhcmQoZWwsIHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcXG51aS5zdGF0dXNUZXh0KGNhcmQuYm9keSwgJ1N5bmNlZCBhIG1pbnV0ZSBhZ28nLCAnc3VjY2VzcycpO1wiLCB7IGxhYmVsOiAnQ2FyZCBjb2RlJyB9KTtcblxuICB1aS5kaWZmKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGFuZ2VkIGxpbmVzJyksIFtcbiAgICB7IGtpbmQ6ICdnYXAnLCBjb3VudDogNCB9LFxuICAgIHsga2luZDogJ3NhbWUnLCB0ZXh0OiAnIyMgUmVhZGluZyBsaXN0JyB9LFxuICAgIHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0OiAnVHdvIG5vdGVzIHRvIHJlYWQuJyB9LFxuICAgIHsga2luZDogJ2FkZGVkJywgdGV4dDogJ1RocmVlIG5vdGVzIHRvIHJlYWQuJyB9LFxuICBdLCB7XG4gICAgbGFiZWw6ICdDaGFuZ2VzIHRvIHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIGxpbmVBY3Rpb246IHsgaWNvbjogJ2NvcHknLCBsYWJlbDogJ0NvcHkgdGhpcyBsaW5lJywgb25DbGljazogKGF0KSA9PiB2b2lkIG5hdmlnYXRvci5jbGlwYm9hcmQud3JpdGVUZXh0KGF0LmxpbmUudGV4dCkgfSxcbiAgICBvbkxpbmU6IChhdCkgPT4geyBpZiAoYXQubGluZS5raW5kID09PSAnYWRkZWQnKSB1aS50aHJlYWRUZXh0KGF0LnVuZGVyKCksICdBIHBsYWNlIHVuZGVyIGEgbGluZSwgZm9yIGEgcmVtYXJrLicpOyB9LFxuICB9KTtcblxuICBjb25zdCBoZWFkaW5nID0gdWkuc2VjdGlvbkhlYWRpbmcoZWwsIHsgdGl0bGU6ICdDb2xsZWN0aW9uJywgZXh0cmE6ICczIGl0ZW1zJywgbGV2ZWw6IDMgfSk7XG4gIHVpLmJ1dHRvbihoZWFkaW5nLmFjdGlvbnMsIHsgdGV4dDogJ1JlZnJlc2gnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVXAgdG8gZGF0ZScpIH0pO1xuICB1aS5zdGF0VGlsZXMoZWwsIFt7IHZhbHVlOiAnMycsIGxhYmVsOiAnSXRlbXMnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMyBpdGVtcycpIH0sIHsgdmFsdWU6ICcxJywgbGFiZWw6ICdVbnJlYWQnIH1dKTtcbiAgY29uc3Qgc2hhcmVzID0gW3sgbGFiZWw6ICdOb3RlcycsIHZhbHVlOiAxMiwgdGV4dDogJzEyIGl0ZW1zJyB9LCB7IGxhYmVsOiAnTGlua3MnLCB2YWx1ZTogNCwgdGV4dDogJzQgaXRlbXMnIH1dO1xuICB1aS5waWUoZWwsIHsgbGFiZWw6ICdTaGFyZSBvZiBpdGVtcyBieSBraW5kJywgc2xpY2VzOiBzaGFyZXMgfSk7XG4gIHVpLnN0YXR1c1RleHQoZWwsIHNoYXJlcy5tYXAoKHMsIGkpID0+IGAke3MubGFiZWx9OiAke3VpLnBpZUNvbG9yKGkpfWApLmpvaW4oJywgJykpO1xuICBjb25zdCBncmlkID0gdWkubWVkaWFHcmlkKGVsLCB7IG1pbldpZHRoOiAxMjAgfSk7XG4gIGZvciAoY29uc3QgdGl0bGUgb2YgWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXSkge1xuICAgIGNvbnN0IGl0ZW0gPSB1aS5tZWRpYUNhcmQoZ3JpZCwgeyBhcnQ6IHsgdGl0bGUgfSwgdGl0bGUgfSk7XG4gICAgdWkucmF0aW5nKGl0ZW0uYm9keSwgeyB2YWx1ZTogNCB9KTtcbiAgICB1aS5maWd1cmVzKGl0ZW0uYm9keSwgW3sgdGV4dDogJzEyJywgbGFiZWw6ICdOb3RlcycsIGljb246ICdmaWxlLXRleHQnIH1dKTtcbiAgICB1aS5idXR0b24oaXRlbS5mb290ZXIsIHsgdGV4dDogJ09wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7dGl0bGV9YCkgfSk7XG4gIH1cbiAgdWkuYXJ0d29yayh1aS5tZWRpYUdyaWQoZWwsIHsgbGF5b3V0OiAnc3RyaXAnLCBtaW5XaWR0aDogODAgfSksIHsgdGl0bGU6ICdObyBjb3ZlcicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdObyBjb3ZlciB5ZXQnKSB9KTtcbiAgdWkubW9udGhHcmlkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb250aCcpLCB7IG1vbnRoOiBuZXcgRGF0ZSgpLCBldmVudHM6IChkYXkpID0+IChkYXkuZW5kc1dpdGgoJy0xNScpID8gW3sgdGl0bGU6ICdSZXZpZXcnLCBsZWFkOiAnOTowMCcgfV0gOiBbXSkgfSk7XG4gIC8vIE9uZSBudW1iZXIgYSBkYXksIHdpdGggYSBkYXkgcGlja2VkOiBhIGNvdW50IHRvIGNsaWNrIHRocm91Z2ggdG8gYSBsaXN0LlxuICBjb25zdCBjb3VudGVkID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01vbnRoIG9mIGNvdW50cycpO1xuICB1aS5tb250aEdyaWQoY291bnRlZCwgeyBtb250aDogbmV3IERhdGUoKSwgb25lTGluZTogdHJ1ZSwgbWF4OiAxLCBwaWNrZWQ6IGAke25ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCA3KX0tMTZgLCBldmVudHM6IChkYXkpID0+ICgvLSgwMnwwOXwxNikkLy50ZXN0KGRheSkgPyBbeyB0aXRsZTogJzQnLCB0b29sdGlwOiAnNCBmaW5pc2hlZCcgfV0gOiBbXSkgfSk7XG5cbiAgY29uc3QgdGFsayA9IHVpLnRocmVhZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnVGhyZWFkJykpO1xuICB0YWxrLmV2ZW50KCdOb3YgMjYsIDk6MDAgQU0gXHUwMEI3IEl0ZW0gYWRkZWQnKTtcbiAgY29uc3QgYXNrZWQgPSB0YWxrLmVudHJ5KCk7XG4gIHVpLnRocmVhZFRleHQodWkuY2FyZChhc2tlZC5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ0FkYScsIGljb246ICd1c2VyJyB9KS5ib2R5LCAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jyk7XG4gIGNvbnN0IGFuc3dlciA9IGFza2VkLnJlcGxpZXMoKS5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYW5zd2VyLmVsLCB7IGNvbXBhY3Q6IHRydWUsIHRpdGxlOiAnWW91JywgaWNvbjogJ3VzZXInLCB0b25lOiAnYWNjZW50JyB9KS5ib2R5LCAnTm90IHlldC5cXG5BZnRlciB0aGUgcmV2aWV3LicpO1xuXG4gIGNvbnN0IGNoYXQgPSB1aS5jaGF0KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGF0JykpO1xuICBjaGF0LnN5c3RlbSgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IHF1ZXN0aW9uID0gY2hhdC5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInLCBtZXRhOiAnOTowMiBBTScgfSk7XG4gIHVpLnRocmVhZFRleHQocXVlc3Rpb24uYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICB1aS50aHJlYWRUZXh0KGNoYXQubWVzc2FnZSh7IHNpZGU6ICdlbmQnLCBtZXRhOiAnOTowNSBBTScgfSkuYm9keSwgJ05vdCB5ZXQuJyk7XG5cbiAgY29uc3Qgcm9vbSA9IHVpLmNoYXQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NoYXQsIGZsYXQnKSwgeyBsb29rOiAnZmxhdCcgfSk7XG4gIGNvbnN0IGJ1aWx0ID0gcm9vbS5tZXNzYWdlKHsgYXV0aG9yOiAnTWFyY3VzJywgcm9sZTogJ0VuZ2luZWVyJywgZmFjZTogeyB0ZXh0OiAnTWFyY3VzJywgY29sb3I6ICdibHVlJyB9LCBtZXRhOiAnOTozMSBBTScgfSk7XG4gIHVpLnRocmVhZFRleHQoYnVpbHQuYm9keSwgJ1RoZSBtYXAgd29ya3MsIHRoZSBsaXN0IGlzIG5leHQuJyk7XG4gIGJ1aWx0LmZvbGQoeyBzdW1tYXJ5OiAnRWRpdGVkIDMgZmlsZXMsIHJhbiAyIGNvbW1hbmRzJyB9KS5ib2R5LnN5c3RlbSgnRWRpdGVkIG1hcC50cycpO1xuICBidWlsdC5yZWFjdGlvbnMoW3sgZW1vamk6ICdcdUQ4M0RcdURDNEQnLCBjb3VudDogMSwgbWluZTogdHJ1ZSwgbGFiZWw6ICdZb3UnIH1dKTtcbiAgdWkudGhyZWFkVGV4dChyb29tLm1lc3NhZ2UoeyBzaWRlOiAnZW5kJywgYXV0aG9yOiAnWW91JywgZmFjZTogeyB0ZXh0OiAnWW91JyB9LCBtZXRhOiAnOTo0MCBBTScgfSkuYm9keSwgJ0tlZXAgdGhlIG9sZCBwYWdlIHVudGlsIHRoaXMgaXMgZG9uZS4nKTtcblxuICAvLyBXaGF0IGEgbWVzc2FnZSBuYW1lcywgYSBjaG9pY2UgYmV0d2VlbiBkcmF3aW5ncywgYW5kIGEgbG9uZyB0ZXh0IGN1dCB0byBpdHMgZmlyc3QgbGluZXMuXG4gIHVpLmxpbmtDYXJkKGVsLCB7IGljb246ICdsaXN0LXRvZG8nLCB0aXRsZTogJ0FQUC0xMiBTaG93IHRoZSBwYWNraW5nIGxpc3QnLCBtZXRhOiAnV29ya2luZycsIG9uQ2xpY2s6ICgpID0+IHVpLm5vdGljZSgnT3BlbnMgdGhlIHRpY2tldCcpIH0pO1xuICB1aS5waWN0dXJlQ2hvaWNlKGVsLCB7XG4gICAgbGFiZWw6ICdXaGljaCBsYXlvdXQ/JyxcbiAgICBvcHRpb25zOiBbJ09uZSBsaXN0JywgJ0EgY2FyZCBwZXIgcGVyc29uJ10ubWFwKChsYWJlbCkgPT4gKHsgbGFiZWwsIGRyYXc6IChhdCkgPT4gdm9pZCB1aS5jYXJkKGF0LCB7IHRpdGxlOiBsYWJlbCwgY29tcGFjdDogdHJ1ZSB9KS5ib2R5LmFwcGVuZCgnVGVudCwgc3RvdmUsIG1hcCcpIH0pKSxcbiAgICBvblBpY2s6IChpKSA9PiB1aS5ub3RpY2UoaSA/ICdBIGNhcmQgcGVyIHBlcnNvbicgOiAnT25lIGxpc3QnKSxcbiAgfSk7XG4gIGNvbnN0IGxvbmcgPSBlbC5jcmVhdGVEaXYoeyB0ZXh0OiAnRWFjaCBwZXJzb24gaGFzIGEgY2FyZCB3aXRoIHdoYXQgdGhleSBjYXJyeS4gJy5yZXBlYXQoMjApIH0pO1xuICB1aS5jbGlwKGxvbmcsIHsgbGluZXM6IDMgfSk7XG5cbiAgLy8gQW4gYWRkcmVzcyBiYXI6IGEgbG9jYXRpb24gYXQgcmVzdCwgYSBib3ggd2l0aCBncm91cGVkIHJlc3VsdHMgb25jZSBjbGlja2VkLlxuICBjb25zdCBzaGVsZk5hbWVzID0gWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXTtcbiAgY29uc3QgYmFyID0gdWkub21uaWJveCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQWRkcmVzcyBiYXInKSwge1xuICAgIGljb246ICdmaWxlLXRleHQnLFxuICAgIG9uUXVlcnk6IChxKSA9PiBiYXIuc2V0UmVzdWx0cyhbeyB0aXRsZTogJ1NoZWx2ZXMnLCByb3dzOiBzaGVsZk5hbWVzLmZpbHRlcigobikgPT4gbi50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEudG9Mb3dlckNhc2UoKSkpLm1hcCgodGl0bGUpID0+ICh7IHRpdGxlLCBpY29uOiAnZmlsZS10ZXh0JyB9KSkgfV0pLFxuICAgIG9uQ2hvb3NlOiAocm93KSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7cm93LnRpdGxlfWApLFxuICB9KTtcbiAgYmFyLmxvY2F0aW9uRWwuc2V0VGV4dCgnUmVhZGluZyBsaXN0Jyk7XG5cbiAgLy8gUm93cyBpbiBhIG5hcnJvdyBwYW5lLCBhIHRhYmxlIHdoZXJlIHRoZXJlIGlzIHJvb206IGRyYXduIGFnYWluIGFzIHRoZSBwYW5lbCBpcyByZXNpemVkIGFjcm9zcyBhIHdpZHRoLlxuICBjb25zdCBzaGVsdmVzID0gW3sgbmFtZTogJ1JlYWRpbmcgbGlzdCcsIG5vdGVzOiAnMTInIH0sIHsgbmFtZTogJ0lkZWFzJywgbm90ZXM6ICc0JyB9XTtcbiAgY29uc3QgbGF5b3V0ID0gdWkucmVzcG9uc2l2ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUmVzcG9uc2l2ZSBsYXlvdXQnKSwge1xuICAgIHJlbmRlcjogKGFyZWEsIGZvcm1hdCkgPT4ge1xuICAgICAgaWYgKGZvcm1hdCA9PT0gJ25hcnJvdycpIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KGFyZWEsIHsgdGl0bGU6IHMubmFtZSwgbWV0YTogcy5ub3RlcyB9KTtcbiAgICAgIGVsc2UgdWkudGFibGUoYXJlYSwgeyBjb2x1bW5zOiBbeyBrZXk6ICduYW1lJywgdGl0bGU6ICdTaGVsZicsIGNlbGw6IChzKSA9PiBzLm5hbWUgfSwgeyBrZXk6ICdub3RlcycsIHRpdGxlOiAnTm90ZXMnLCBjZWxsOiAocykgPT4gcy5ub3RlcyB9XSwgcm93czogc2hlbHZlcyB9KTtcbiAgICB9LFxuICB9KTtcbiAgLy8gQ2FyZHMgc2lkZSBieSBzaWRlIHRoYXQgcmUtd3JhcCBieSB0aGVtc2VsdmVzLlxuICBjb25zdCB3cmFwcGluZyA9IHVpLmNvbHVtbkdyaWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvbHVtbiBncmlkJyksIHsgbWluOiAyMDAgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5jYXJkKHdyYXBwaW5nLCB7IHRpdGxlOiBzLm5hbWUsIGNvbXBhY3Q6IHRydWUgfSk7XG4gIC8vIEEgbGlzdCBhbmQgdGhlIHNoZWxmIGl0IG9wZW5zOiBzaWRlIGJ5IHNpZGUsIG9yIG9uZSBhdCBhIHRpbWUgd2l0aCBCYWNrIHdoZW4gdGhlIHBhbmUgaXMgbmFycm93LlxuICBjb25zdCBtZCA9IHVpLm1hc3RlckRldGFpbCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTGlzdCBhbmQgaXRlbScpLCB7IG9uQmFjazogKCkgPT4gbWQuc2V0T3BlbihmYWxzZSkgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KG1kLm1hc3RlciwgeyB0aXRsZTogcy5uYW1lLCBvbkNsaWNrOiAoKSA9PiB7IG1kLmRldGFpbC5zZXRUZXh0KHMubmFtZSk7IG1kLnNldE9wZW4odHJ1ZSk7IH0gfSk7XG4gIC8vIE9uZSB0aGluZyBmcm9tIHRoZSBwYWdlLCBhdCBpdHMgcmlnaHQgZWRnZS4gQSBwbHVnaW4gcGFzc2VzIGl0cyB2aWV3IGFzIGBwYWdlYCwgYW5kIGNsb3NlcyBpdCB3aGVuIHRoZSBwYWdlIGdvZXMuXG4gIGxldCBkcmF3ZXI6IERyYXdlckhhbmRsZSB8IG51bGwgPSBudWxsO1xuICBjb25zdCBjbG9zZURyYXdlciA9ICgpID0+IHtcbiAgICBkcmF3ZXI/LmRlc3Ryb3koKTtcbiAgICBkcmF3ZXIgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcGVuZXIgPSB1aS5idXR0b24odWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0RyYXdlcicpLCB7XG4gICAgdGV4dDogJ0Fib3V0IHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IGNsb3NlID0gKCkgPT4ge1xuICAgICAgICBjbG9zZURyYXdlcigpO1xuICAgICAgICBvcGVuZXIuZWwuZm9jdXMoKTtcbiAgICAgIH07XG4gICAgICBkcmF3ZXIgPSB1aS5kcmF3ZXIoeyBsYWJlbDogJ1JlYWRpbmcgbGlzdCcsIHBhZ2U6IGVsLnBhcmVudEVsZW1lbnQhLCBvbkNsb3NlOiBjbG9zZSB9KTtcbiAgICAgIGRyYXdlci5oZWFkLmNyZWF0ZURpdih7IHRleHQ6ICdSZWFkaW5nIGxpc3QnIH0pO1xuICAgICAgdWkuYnV0dG9uKGRyYXdlci5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Nsb3NlJywgb25DbGljazogY2xvc2UgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShkcmF3ZXIuYm9keSwgW3sga2V5OiAnRm9sZGVyJywgdmFsdWU6ICdOb3Rlcy9MaXN0cycgfV0pO1xuICAgIH0sXG4gIH0pO1xuICAvLyBUaGUgc2FtZSB3YXRjaCBvbiBhbiBlbGVtZW50IG9mIHlvdXIgb3duLCB0byBjaGFuZ2Ugc29tZXRoaW5nIHdpdGhvdXQgcmVkcmF3aW5nIGl0LlxuICBjb25zdCBzdGF0dXMgPSB1aS5zdGF0dXNUZXh0KGVsLCBgRm9ybWF0OiAke2xheW91dC5mb3JtYXR9YCk7XG4gIGNvbnN0IHdhdGNoID0gdWkud2F0Y2hGb3JtYXQobGF5b3V0LmVsLCAoZm9ybWF0KSA9PiBzdGF0dXMuc2V0VGV4dChgRm9ybWF0OiAke2Zvcm1hdH1gKSk7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgbGF5b3V0LnN0b3AoKTtcbiAgICBtZC5zdG9wKCk7XG4gICAgY2xvc2VEcmF3ZXIoKTtcbiAgICB3YXRjaC5zdG9wKCk7XG4gIH07XG59XG5cbi8qKiBBIGNhcmQgdGhhdCBsaXN0cyB0d28gb2YgaXRzIGZpdmUgbm90ZXM6IGEgcmVzdCBvZiB0aGUgcG9pbnRlciwgb3IgaXRzIGxhc3QgbGluZSwgZ3Jvd3MgaXQgdG8gYWxsIG9mIHRoZW0uICovXG5mdW5jdGlvbiBkcmF3UGVlayhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgLy8gQSBwYXJ0IG5ld2VyIHRoYW4gdGhlIGFwcCBpdCBydW5zIGluIGlzIG5vdCB0aGVyZTogbGVhdmUgaXRzIHNlY3Rpb24gb3V0IHJhdGhlciB0aGFuIGJyZWFrIHRoZSBwYWdlLlxuICBpZiAoIXVpLnBlZWspIHJldHVybjtcbiAgY29uc3Qgbm90ZXMgPSBbJ1JlYWRpbmcgbGlzdCcsICdJZGVhcycsICdQYWNraW5nIGZvciB0aGUgdHJpcCcsICdRdWVzdGlvbnMgZm9yIEFkYScsICdSZWNpcGVzIHRvIHRyeSddO1xuICBjb25zdCBkcmF3ID0gKHBhcmVudDogSFRNTEVsZW1lbnQsIGNvdW50OiBudW1iZXIpID0+IHtcbiAgICBjb25zdCBjYXJkID0gdWkuY2FyZChwYXJlbnQsIHsgdGl0bGU6ICdQaW5uZWQgbm90ZXMnLCBjb21wYWN0OiB0cnVlIH0pO1xuICAgIGZvciAoY29uc3QgdGl0bGUgb2Ygbm90ZXMuc2xpY2UoMCwgY291bnQpKSB1aS5saXN0Um93KGNhcmQuYm9keSwgeyB0aXRsZSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gICAgcmV0dXJuIGNhcmQ7XG4gIH07XG4gIGNvbnN0IGNhcmQgPSBkcmF3KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYXJkIHRoYXQgZ3Jvd3MnKSwgMik7XG4gIGNvbnN0IG1vcmUgPSB1aS5idXR0b24oY2FyZC5ib2R5LCB7IHRleHQ6IGArJHtub3Rlcy5sZW5ndGggLSAyfSBtb3JlYCwgdmFyaWFudDogJ2xpbmsnIH0pO1xuICB1aS5wZWVrKGNhcmQuZWwsIHsgbGFiZWw6ICdBbGwgcGlubmVkIG5vdGVzJywgZHJhdzogKHBhcmVudCkgPT4gdm9pZCBkcmF3KHBhcmVudCwgbm90ZXMubGVuZ3RoKSwgdHJpZ2dlcnM6IFttb3JlLmVsXSB9KTtcbn1cbiIsICIvLyBFdmVyeXRoaW5nIHRoYXQgb3BlbnMgb3ZlciB0aGUgcGFnZTogbW9kYWxzLCBwb3BvdmVycywgbWVudXMgYW5kIG5vdGljZXMsIGFuZCB0aGUgc3RhbmRhcmQgYWN0aW9ucy5cbmltcG9ydCB7IHVpLCB0eXBlIEFjdGlvbklkLCB0eXBlIE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IGRyYXdGbG9hdGluZyB9IGZyb20gJy4vZmxvYXRpbmcnO1xuXG4vKiogYGhvc3RgIGlzIHdoYXQgdGhlIGZsb2F0aW5nIGJ1dHRvbiBzaXRzIG92ZXIuIFJldHVybnMgd2hhdCByZW1vdmVzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdEaWFsb2dzKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHsgYXBwIH0gPSBwbHVnaW47XG5cbiAgY29uc3QgbW9kYWxzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9kYWxzJyksIHsgbGFiZWw6ICdNb2RhbHMnIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0NvbmZpcm0nLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuY29uZmlybShhcHAsIHsgdGl0bGU6ICdEaXNjYXJkIGNoYW5nZXMnLCBtZXNzYWdlOiAnRGlzY2FyZCB0aGUgY2hhbmdlcyB0byB0aGlzIGl0ZW0/JywgYWN0aW9uOiAnRGlzY2FyZCcsIGRhbmdlcjogdHJ1ZSB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHsgdGV4dDogJ1Byb21wdCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkucHJvbXB0KGFwcCwgeyB0aXRsZTogJ1JlbmFtZSBpdGVtJywgbGFiZWw6ICdOYW1lJywgdmFsdWU6ICdSZWFkaW5nIGxpc3QnLCBhY3Rpb246ICdSZW5hbWUnIH0pIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0Nob29zZScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5jaG9vc2UoYXBwLCB7XG4gICAgICB0aXRsZTogJ1BpY2sgYSB0ZW1wbGF0ZScsXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2JsYW5rJywgdGV4dDogJ0JsYW5rJywgZGV0YWlsOiAnQW4gZW1wdHkgbm90ZScsIGljb246ICdmaWxlJyB9LCB7IHZhbHVlOiAnZGFpbHknLCB0ZXh0OiAnRGFpbHkgbm90ZScsIGRldGFpbDogJ0hlYWRpbmdzIGZvciB0aGUgZGF5JywgaWNvbjogJ2NhbGVuZGFyJyB9XSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRm9ybScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5mb3JtKGFwcCwge1xuICAgICAgdGl0bGU6ICdJbXBvcnQgaXRlbXMnLCBhY3Rpb246ICdJbXBvcnQnLCBtZXNzYWdlOiAnQ29waWVzIHRoZSBpdGVtcyBmcm9tIGEgZm9sZGVyIGludG8gdGhpcyBsaXN0LicsXG4gICAgICBmaWVsZHM6IFtcbiAgICAgICAgeyBpZDogJ3BhdGgnLCBraW5kOiAndGV4dCcsIGxhYmVsOiAnRm9sZGVyJywgcGxhY2Vob2xkZXI6ICdOb3Rlcy9MaXN0cycgfSxcbiAgICAgICAgeyBpZDogJ2tpbmQnLCBraW5kOiAnc2VsZWN0JywgbGFiZWw6ICdLaW5kJywgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlJywgbGFiZWw6ICdOb3RlJyB9LCB7IHZhbHVlOiAnbGluaycsIGxhYmVsOiAnTGluaycgfV0gfSxcbiAgICAgICAgeyBpZDogJ3doZW4nLCBraW5kOiAnY2hvaWNlJywgbGFiZWw6ICdXaGVuJywgdmFsdWU6ICdub3cnLCBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdycsIGxhYmVsOiAnTm93JyB9LCB7IHZhbHVlOiAnbGF0ZXInLCBsYWJlbDogJ1RvbmlnaHQnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwYXJ0cycsIGtpbmQ6ICdtdWx0aScsIGxhYmVsOiAnSW5jbHVkZScsIHZhbHVlOiBbJ3RhZ3MnXSwgb3B0aW9uczogW3sgdmFsdWU6ICd0YWdzJywgbGFiZWw6ICdUYWdzJyB9LCB7IHZhbHVlOiAnbGlua3MnLCBsYWJlbDogJ0xpbmtzJyB9XSB9LFxuICAgICAgICB7IGlkOiAnb3BlbicsIGtpbmQ6ICdjaGVja2JveCcsIGxhYmVsOiAnT3BlbiB3aGVuIGRvbmUnLCB2YWx1ZTogdHJ1ZSB9LFxuICAgICAgXSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRGlhbG9nJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmRpYWxvZyhhcHAsIHtcbiAgICAgIHRpdGxlOiAnRXhwb3J0IGl0ZW1zJywgaWNvbjogJ2Rvd25sb2FkJyxcbiAgICAgIHJlbmRlcjogKGJvZHkpID0+IHZvaWQgdWkua2V5VmFsdWUoYm9keSwgW3sga2V5OiAnSXRlbXMnLCB2YWx1ZTogU3RyaW5nKHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCkgfSwgeyBrZXk6ICdGb3JtYXQnLCB2YWx1ZTogJ01hcmtkb3duJyB9XSksXG4gICAgICBhY3Rpb25zOiBbeyB0ZXh0OiAnRXhwb3J0JywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoY3R4KSA9PiBjdHguY2xvc2UoJ2V4cG9ydGVkJykgfV0sXG4gICAgfSksXG4gIH0pO1xuXG4gIGNvbnN0IGl0ZW1zID0gKCk6IE1lbnVJdGVtU3BlY1tdID0+IFtcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZW5hbWUnKSB9LFxuICAgIHsgdGl0bGU6ICdQaW5uZWQnLCBjaGVja2VkOiB0cnVlLCBvbkNsaWNrOiAoKSA9PiB7fSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIHsgdGl0bGU6ICdEZWxldGUnLCBpY29uOiAndHJhc2gtMicsIGRhbmdlcjogdHJ1ZSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0RlbGV0ZScpIH0sXG4gIF07XG4gIGNvbnN0IGZsb2F0aW5nID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUG9wb3ZlcnMgYW5kIG1lbnVzJyksIHsgbGFiZWw6ICdQb3BvdmVycyBhbmQgbWVudXMnIH0pO1xuICBjb25zdCBhbmNob3IgPSB1aS5idXR0b24oZmxvYXRpbmcsIHtcbiAgICB0ZXh0OiAnUG9wb3ZlcicsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgcG9wID0gdWkucG9wb3ZlcihhbmNob3IuZWwsIHsgdGl0bGU6ICdRdWljayBub3RlJywgaWNvbjogJ21lc3NhZ2UtY2lyY2xlJywgcXVvdGU6ICdUaGUgdGV4dCBpdCBpcyBhYm91dC4nIH0pO1xuICAgICAgdWkudGV4dElucHV0KHBvcC5ib2R5LCB7IHBsYWNlaG9sZGVyOiAnQWRkIGEgbm90ZScsIGxhYmVsOiAnTm90ZScgfSk7XG4gICAgICB1aS5idXR0b24ocG9wLmZvb3RlciwgeyB0ZXh0OiAnU2F2ZScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gcG9wLmNsb3NlKCkgfSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIFVuZGVyIHRoZSBidXR0b24sIG5vdCBhdCB0aGUgcG9pbnRlcjogYSBidXR0b24gcHJlc3NlZCBmcm9tIHRoZSBrZXlib2FyZCBoYXMgbm8gcG9pbnRlciBwb3NpdGlvbi5cbiAgY29uc3Qgb3BlbmVyID0gdWkuYnV0dG9uKGZsb2F0aW5nLCB7XG4gICAgdGV4dDogJ01lbnUnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IHsgbGVmdCwgYm90dG9tIH0gPSBvcGVuZXIuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICB1aS5tZW51KGl0ZW1zKCksIHsgeDogbGVmdCwgeTogYm90dG9tIH0sIHsgZG9jOiBvcGVuZXIuZWwub3duZXJEb2N1bWVudCB9KTtcbiAgICB9LFxuICB9KTtcbiAgdWkubWVudUJ1dHRvbihmbG9hdGluZywgeyB0ZXh0OiAnQWRkIHRvXHUyMDI2JywgaXRlbXMgfSk7XG4gIHVpLm1vcmVCdXR0b24oZmxvYXRpbmcsIGl0ZW1zKTtcbiAgdWkuc3BsaXRCdXR0b24oZmxvYXRpbmcsIHsgdGV4dDogJ1NoYXJlJywgbGFiZWw6ICdNb3JlIHdheXMgdG8gc2hhcmUnLCBpdGVtczogaXRlbXMoKSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1NoYXJlZCcpIH0pO1xuXG4gIGNvbnN0IG5vdGljZXMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdOb3RpY2VzJyksIHsgbGFiZWw6ICdOb3RpY2VzJyB9KTtcbiAgZm9yIChjb25zdCBraW5kIG9mIFsnaW5mbycsICdzdWNjZXNzJywgJ2Vycm9yJ10gYXMgY29uc3QpIHtcbiAgICB1aS5idXR0b24obm90aWNlcywgeyB0ZXh0OiBraW5kLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgVGhpcyBpcyBhICR7a2luZH0gbm90aWNlLmAsIHsga2luZCB9KSB9KTtcbiAgfVxuICB1aS5idXR0b24obm90aWNlcywge1xuICAgIHRleHQ6ICdXaXRoIGFuIGFjdGlvbicsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJzIgaXRlbXMgbmVlZCByZXZpZXcuJywgeyBhY3Rpb246IHsgdGV4dDogJ1JldmlldycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZXZpZXdpbmcuJykgfSB9KSxcbiAgfSk7XG5cbiAgY29uc3QgbGVhdmUgPSBkcmF3RmxvYXRpbmcoZWwsIHBsdWdpbiwgaG9zdCk7XG5cbiAgLy8gQSBzdGFuZGFyZCBhY3Rpb24gaGFzIGl0cyBpY29uLCBsYWJlbCBhbmQgbG9vayBhbHJlYWR5LiBgZGVsZXRlYCBhbmQgYHJlbW92ZWAgYXNrIGZpcnN0LlxuICBjb25zdCBhY3Rpb25zID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnU3RhbmRhcmQgYWN0aW9ucycpLCB7IGxhYmVsOiAnU3RhbmRhcmQgYWN0aW9ucycgfSk7XG4gIGZvciAoY29uc3QgaWQgb2YgT2JqZWN0LmtleXModWkuU1RBTkRBUkRfQUNUSU9OUykgYXMgQWN0aW9uSWRbXSkge1xuICAgIHVpLmFjdGlvbihhY3Rpb25zLCBpZCwgeyBhcHAsIHN1YmplY3Q6ICdFeGFtcGxlJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UodWkuU1RBTkRBUkRfQUNUSU9OU1tpZF0ubGFiZWwpIH0pO1xuICB9XG4gIHJldHVybiBsZWF2ZTtcbn1cbiIsICIvLyB1aS5mbG9hdGluZ0J1dHRvbjogYSB0YWIgb24gdGhlIGJvdHRvbSBlZGdlIG9mIHRoZSB2aWV3LCB3aXRoIGEgc21hbGwgY29udmVyc2F0aW9uIGluIGl0cyBwYW5lbC4gdWkuZmxvYXRpbmdCb3g6IGEgbm90ZVxuLy8gd3JpdHRlbiBiZXNpZGUgdGhlIHBhZ2UsIG1pbmltaXplZCB0byBhIHRhYiBvZiBpdHMgb3duLlxuaW1wb3J0IHsgdWksIHR5cGUgRmxvYXRpbmdCb3hIYW5kbGUsIHR5cGUgRmxvYXRpbmdQZWVrIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG4vKiogUHV0cyB0aGUgdGFiIG92ZXIgYGhvc3RgIGFuZCBpdHMgY29udHJvbHMgaW4gYGVsYC4gUmV0dXJucyB3aGF0IHJlbW92ZXMgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0Zsb2F0aW5nKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIC8vIEEgcGFydCBuZXdlciB0aGFuIHRoZSBhcHAgaXQgcnVucyBpbiBpcyBub3QgdGhlcmU6IGxlYXZlIGl0cyBzZWN0aW9uIG91dCByYXRoZXIgdGhhbiBicmVhayB0aGUgcGFnZS5cbiAgaWYgKCF1aS5mbG9hdGluZ0J1dHRvbikgcmV0dXJuICgpID0+IHt9O1xuICBsZXQgcGVlazogRmxvYXRpbmdQZWVrIHwgbnVsbCA9IG51bGw7XG4gIGNvbnN0IGNsb3NlUGVlayA9ICgpID0+IHtcbiAgICBwZWVrPy5jbG9zZSgpO1xuICAgIHBlZWsgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcmIgPSB1aS5mbG9hdGluZ0J1dHRvbihob3N0LCB7XG4gICAgc3RhdGU6IHsgcmVwbHk6IHRydWUgfSxcbiAgICBzaXplOiBwbHVnaW4uZGF0YS5wYW5lbFNpemUsXG4gICAgb25SZXNpemU6IChzaXplKSA9PiB7XG4gICAgICBwbHVnaW4uZGF0YS5wYW5lbFNpemUgPSBzaXplO1xuICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgIH0sXG4gICAgYXQ6IHBsdWdpbi5kYXRhLnRhYkF0LFxuICAgIG9uTW92ZTogKGF0KSA9PiB7XG4gICAgICBwbHVnaW4uZGF0YS50YWJBdCA9IGF0O1xuICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgIH0sXG4gICAgLy8gT3BlbmluZyBpdCByZWFkcyB0aGUgcmVwbHkuXG4gICAgb25Ub2dnbGU6IChvcGVuKSA9PiB7XG4gICAgICBpZiAoIW9wZW4pIHJldHVybjtcbiAgICAgIGNsb3NlUGVlaygpO1xuICAgICAgb3JiLnNldFN0YXRlKHt9KTtcbiAgICB9LFxuICB9KTtcbiAgb3JiLnBhbmVsLnRpdGxlKHsgdGV4dDogJ1JlYWRpbmcgbGlzdCcsIHRvbmU6ICdhY2NlbnQnLCBzdGF0dXNMYWJlbDogJ09wZW4nIH0pO1xuICBjb25zdCB0YWxrID0gdWkuY2hhdChvcmIucGFuZWwuYm9keSk7XG4gIGNvbnN0IHNheSA9ICh0ZXh0OiBzdHJpbmcpID0+IHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgc2lkZTogJ2VuZCcgfSkuYm9keSwgdGV4dCk7XG4gIHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInIH0pLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkuYnV0dG9uKG9yYi5wYW5lbC5hY3Rpb25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2NoZWNrJywgbGFiZWw6ICdNYXJrIGFzIGRvbmUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnRG9uZScpIH0pO1xuICB1aS5jb21wb3NlcihvcmIucGFuZWwuZm9vdCwgeyBsYXlvdXQ6ICdjYXJkJywgc3VibWl0SWNvbjogJ2Fycm93LXVwJywgcGxhY2Vob2xkZXI6ICdSZXBseVx1MjAyNicsIG9uU3VibWl0OiAodGV4dCkgPT4gdm9pZCBzYXkodGV4dCkgfSk7XG5cbiAgY29uc3QgY29udHJvbHMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdGbG9hdGluZyBidXR0b24nKSwgeyBsYWJlbDogJ0Zsb2F0aW5nIGJ1dHRvbicgfSk7XG4gIHVpLmJ1dHRvbihjb250cm9scywge1xuICAgIHRleHQ6ICdQZWVrJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBvcmIuc2V0T3BlbihmYWxzZSk7XG4gICAgICBjb25zdCBzaG93biA9IG9yYi5wZWVrKHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCB0b25lOiAnYWNjZW50Jywgc3RhdHVzTGFiZWw6ICdPcGVuJywgdGV4dDogJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycsIG9uQ2xpY2s6ICgpID0+IG9yYi5zZXRPcGVuKHRydWUpIH0pO1xuICAgICAgcGVlayA9IHNob3duO1xuICAgICAgdWkuYnV0dG9uKHNob3duLmhlYWQsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAneCcsIGxhYmVsOiAnRGlzbWlzcycsIG9uQ2xpY2s6IGNsb3NlUGVlayB9KTtcbiAgICAgIHVpLmJ1dHRvbihzaG93bi5waWNrcywge1xuICAgICAgICB0ZXh0OiAnTm90IHlldCcsXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgICBzYXkoJ05vdCB5ZXQuJyk7XG4gICAgICAgICAgb3JiLnNldE9wZW4odHJ1ZSk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9LFxuICB9KTtcbiAgbGV0IGJveDogRmxvYXRpbmdCb3hIYW5kbGUgfCBudWxsID0gbnVsbDtcbiAgaWYgKHVpLmZsb2F0aW5nQm94KVxuICAgIHVpLmJ1dHRvbihjb250cm9scywge1xuICAgICAgdGV4dDogJ0Zsb2F0aW5nIGJveCcsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIC8vIE9uZSBhdCBhIHRpbWU6IHRoZSBidXR0b24gYnJpbmdzIGJhY2sgdGhlIG9uZSB0aGF0IGlzIHRoZXJlLlxuICAgICAgICBpZiAoYm94KSByZXR1cm4gYm94LnJlc3RvcmUoKTtcbiAgICAgICAgYm94ID0gdWkuZmxvYXRpbmdCb3goaG9zdCwgeyB0aXRsZTogJ05ldyBub3RlJywgaWNvbjogJ25vdGVib29rLXBlbicsIG9uQ2xvc2U6ICgpID0+IChib3ggPSBudWxsKSB9KTtcbiAgICAgICAgdWkuY29tcG9zZXIoYm94LmJvZHksIHsgbGF5b3V0OiAnY2FyZCcsIHN1Ym1pdEljb246ICdhcnJvdy11cCcsIHBsYWNlaG9sZGVyOiAnV3JpdGUgd2hpbGUgeW91IGxvb2sgYXQgdGhlIHBhZ2UnLCBvblN1Ym1pdDogKCkgPT4gYm94Py5jbG9zZSgpIH0pO1xuICAgICAgICBib3gucmVzdG9yZSgpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgcmV0dXJuICgpID0+IHtcbiAgICBib3g/LmNsb3NlKCk7XG4gICAgb3JiLmRlc3Ryb3koKTtcbiAgfTtcbn1cbiIsICIvLyBCdXR0b25zIGFuZCBmb3JtIGNvbnRyb2xzLiBgdWkuc2V0dGluZ3Muc2VjdGlvbmAgaXMgYSBoZWFkaW5nIGFuZCBpdHMgY29udGFpbmVyLCBpbiBhIHZpZXcgYXMgaW4gYSBzZXR0aW5ncyB0YWIuXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlJ3MgZWRpdG9yLCBmb3Igd2hlbiB0aGUgcGFnZSBpcyBkcmF3biBvdmVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJbnB1dHMoZWw6IEhUTUxFbGVtZW50LCBhcHA6IEFwcCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBidXR0b25zID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQnV0dG9ucycpLCB7IGxhYmVsOiAnQnV0dG9uIHZhcmlhbnRzJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0RlZmF1bHQnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnUHJpbWFyeScsIHZhcmlhbnQ6ICdwcmltYXJ5JyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0RhbmdlcicsIHZhcmlhbnQ6ICdkYW5nZXInIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnTGluaycsIHZhcmlhbnQ6ICdsaW5rJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnc2V0dGluZ3MnLCBsYWJlbDogJ0NvbmZpZ3VyZScgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdQcmVzc2VkJywgcHJlc3NlZDogdHJ1ZSB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0Rpc2FibGVkJywgZGlzYWJsZWQ6IHRydWUgfSk7XG5cbiAgY29uc3QgZmllbGRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0ZpZWxkcycpO1xuICAvLyBBIGZpZWxkIG5hbWVzIGl0cyBjb250cm9sIGFuZCBzaG93cyBpdHMgaGludCBhbmQgZXJyb3IuXG4gIGNvbnN0IG5hbWUgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdOYW1lJywgaGludDogJ1Nob3duIGluIHRoZSBsaXN0cy4nLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQobmFtZS5jb250cm9sLCB7IHZhbHVlOiAnUmVhZGluZyBsaXN0Jywgb25JbnB1dDogKHYpID0+IG5hbWUuc2V0RXJyb3Iodi50cmltKCkgPyBudWxsIDogJ0VudGVyIGEgbmFtZS4nKSB9KTtcbiAgY29uc3Qga2V5ID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnQVBJIGtleScsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChrZXkuY29udHJvbCwgeyBzZWNyZXQ6IHRydWUsIHBsYWNlaG9sZGVyOiAnUGFzdGUgdGhlIGtleScgfSk7XG4gIGNvbnN0IG5vdGUgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdEZXNjcmlwdGlvbicsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChub3RlLmNvbnRyb2wsIHsgbXVsdGlsaW5lOiB0cnVlLCByb3dzOiAzLCBwbGFjZWhvbGRlcjogJ1doYXQgdGhlIGl0ZW0gaXMgZm9yJyB9KTtcbiAgdWkudGV4dElucHV0KHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0R1ZScsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IHR5cGU6ICdkYXRlJywgdmFsdWU6ICcyMDI2LTAzLTA1JyB9KTtcbiAgdWkudGV4dElucHV0KHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0JpbGxpbmcgbW9udGgnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyB0eXBlOiAnbW9udGgnLCB2YWx1ZTogJzIwMjYtMDMnIH0pO1xuICBjb25zdCBpbnZhbGlkID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnTGltaXQnLCBpbmxpbmU6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChpbnZhbGlkLmNvbnRyb2wsIHsgdHlwZTogJ251bWJlcicsIHZhbHVlOiAnMCcgfSk7XG4gIGludmFsaWQuc2V0RXJyb3IoJ0VudGVyIGEgbnVtYmVyIGFib3ZlIDAuJyk7XG4gIGNvbnN0IGtpbmQgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdLaW5kJywgaW5saW5lOiB0cnVlIH0pO1xuICAvLyBQaWNrZWQgd2l0aCBDbWQgaGVsZCwgYSBraW5kIGlzIGZvciB0aGlzIGl0ZW0gb25seTogdGhlIHJpbmcgc2F5cyBzby5cbiAgY29uc3Qga2luZHMgPSB1aS5kcm9wZG93bihraW5kLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGluaycgfV0sIHZhbHVlOiAnbm90ZScsIG9uY2U6IHRydWUsXG4gICAgb25DaGFuZ2U6IChfa2luZCwgZm9yT25jZSkgPT4gdWkub25jZS5tYXJrKGtpbmRzLmVsLCAnS2luZCcsIGZvck9uY2UgPT09IHRydWUpLFxuICB9KTtcblxuICBjb25zdCBzd2l0Y2hlcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdTd2l0Y2hlcyBhbmQgc2xpZGVycycpO1xuICBjb25zdCB0b2dnbGVzID0gdWkudG9vbGJhcihzd2l0Y2hlcywgeyBsYWJlbDogJ1N3aXRjaGVzJyB9KTtcbiAgdWkudG9nZ2xlKHRvZ2dsZXMsIHsgdmFsdWU6IHRydWUsIGxhYmVsOiAnU2hvdyBmaW5pc2hlZCBpdGVtcycgfSk7XG4gIHVpLnRvZ2dsZSh0b2dnbGVzLCB7IHZhbHVlOiBmYWxzZSwgbGFiZWw6ICdTeW5jIGl0ZW1zJywgZGlzYWJsZWQ6IHRydWUgfSk7XG4gIHVpLnNsaWRlcih1aS5maWVsZChzd2l0Y2hlcywgeyBsYWJlbDogJ0l0ZW1zIHBlciBwYWdlJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgbWluOiAxMCwgbWF4OiA1MCwgc3RlcDogNSwgdmFsdWU6IDI1LCBsYWJlbDogJ0l0ZW1zIHBlciBwYWdlJywgb25DaGFuZ2U6ICgpID0+IHt9IH0pO1xuXG4gIGNvbnN0IGxpc3RzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xpc3RzIHRvIHBpY2sgZnJvbScpO1xuICB1aS5jaGVja0xpc3QodWkuZmllbGQobGlzdHMsIHsgbGFiZWw6ICdTaG93IGtpbmRzJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogW1xuICAgICAgeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZXMnLCBkZXRhaWw6ICdNYXJrZG93biBmaWxlcyBpbiB0aGlzIHByb2plY3QnIH0sXG4gICAgICB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rcycgfSxcbiAgICAgIHsgdmFsdWU6ICdmaWxlJywgdGV4dDogJ0ZpbGVzJywgZGV0YWlsOiAnTm90IHN1cHBvcnRlZCB5ZXQnLCBkaXNhYmxlZDogdHJ1ZSB9LFxuICAgIF0sXG4gICAgdmFsdWU6IFsnbm90ZScsICdsaW5rJ10sXG4gIH0pO1xuICB1aS5jaG9pY2VMaXN0KHVpLmZpZWxkKGxpc3RzLCB7IGxhYmVsOiAnT3BlbiBpdGVtcyBpbicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIGluZGljYXRvcjogJ3JhZGlvJyxcbiAgICBvcHRpb25zOiBbXG4gICAgICB7IHZhbHVlOiAndGFiJywgdGV4dDogJ0EgbmV3IHRhYicsIGRldGFpbDogJ0tlZXBzIHRoaXMgdmlldyBvcGVuJywgaWNvbjogJ3BsdXMtc3F1YXJlJywgdGFnOiAnRGVmYXVsdCcsIGtleTogJzEnIH0sXG4gICAgICB7IHZhbHVlOiAnc3BsaXQnLCB0ZXh0OiAnQSBzcGxpdCcsIGljb246ICdjb2x1bW5zLTInLCBrZXk6ICcyJyB9LFxuICAgICAgeyB2YWx1ZTogJ3dpbmRvdycsIHRleHQ6ICdBIG5ldyB3aW5kb3cnLCBpY29uOiAnYXBwLXdpbmRvdycsIGtleTogJzMnLCBkaXNhYmxlZDogdHJ1ZSB9LFxuICAgIF0sXG4gICAgdmFsdWU6ICd0YWInLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG5cbiAgY29uc3QgZ3JpZHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSWNvbiBhbmQgY29sb3VyIGdyaWRzJyk7XG4gIHVpLnBpY2tlckdyaWQodWkuZmllbGQoZ3JpZHMsIHsgbGFiZWw6ICdJY29uJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogWydmb2xkZXInLCAnc3RhcicsICdib29rJywgJ211c2ljJywgJ2NvZGUnXS5tYXAoKG5hbWUpID0+ICh7IHZhbHVlOiBuYW1lLCBsYWJlbDogbmFtZSwgaWNvbjogbmFtZSB9KSksXG4gICAgdmFsdWU6ICdmb2xkZXInLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG4gIHVpLnBpY2tlckdyaWQodWkuZmllbGQoZ3JpZHMsIHsgbGFiZWw6ICdDb2xvdXInLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbJ3JlZCcsICdvcmFuZ2UnLCAnZ3JlZW4nLCAnYmx1ZScsICdwdXJwbGUnXS5tYXAoKG5hbWUpID0+ICh7IHZhbHVlOiBuYW1lLCBsYWJlbDogbmFtZSwgY29sb3I6IGB2YXIoLS1jb2xvci0ke25hbWV9KWAgfSkpLFxuICAgIHZhbHVlOiAnYmx1ZScsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcblxuICBjb25zdCBjb21wb3NlID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvbXBvc2VyJyk7XG4gIHVpLmNvbXBvc2VyKGNvbXBvc2UsIHtcbiAgICBwbGFjZWhvbGRlcjogJ0FkZCBhIGNvbW1lbnQnLCBoaW50OiAnRW50ZXIgc2VuZHMsIFNoaWZ0K0VudGVyIHN0YXJ0cyBhIG5ldyBsaW5lLicsXG4gICAgb25BdHRhY2g6ICgpID0+IFt7IG5hbWU6ICdub3Rlcy5tZCcgfV0sXG4gICAgb25TdWJtaXQ6ICh0ZXh0KSA9PiB2b2lkIHVpLm5vdGljZShgU2VudDogJHt0ZXh0fWApLFxuICB9KTtcblxuICAvLyBNYXJrZG93biB0aGF0IGlzIG5vdCBhIGZpbGUgaXMgd3JpdHRlbiBpbiB0aGUgYXBwJ3Mgb3duIGVkaXRvciwgbm90IGluIGEgdGV4dCBib3guXG4gIGNvbnN0IG1hcmtkb3duID0gdWkuZmllbGQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01hcmtkb3duJyksIHsgbGFiZWw6ICdOb3RlcycsIGhpbnQ6ICdNYXJrZG93biB3b3Jrcy4nLCBmaWxsOiB0cnVlIH0pO1xuICBjb25zdCBub3RlcyA9IHVpLm1hcmtkb3duRmllbGQoYXBwLCBtYXJrZG93bi5jb250cm9sLCB7IHZhbHVlOiAnUmVhZCB0aGUgKipmaXJzdCoqIGNoYXB0ZXIuXFxuXFxuLSBbIF0gdGFrZSBub3RlcycsIHJvd3M6IDMgfSk7XG4gIHJldHVybiAoKSA9PiBub3Rlcy5kZXN0cm95KCk7XG59XG4iLCAiLy8gQSB0b29sYmFyIG92ZXIgdGhlIGl0ZW1zLCBzaG93biBhcyBncm91cGVkIGxpc3Qgcm93cyBvciBhcyBhIHRhYmxlLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4uL2RhdGEnO1xuaW1wb3J0IHsgaXRlbU1lbnUsIGl0ZW1UYWJsZSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuZXhwb3J0IGludGVyZmFjZSBJdGVtRmlsdGVyIHtcbiAgcXVlcnk6IHN0cmluZztcbiAga2luZDogc3RyaW5nO1xuICBsYXlvdXQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJdGVtcyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBmaWx0ZXI6IEl0ZW1GaWx0ZXIpOiB2b2lkIHtcbiAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBsYWJlbDogJ0l0ZW0gZmlsdGVycycgfSk7XG4gIHVpLnNlYXJjaElucHV0KGJhciwge1xuICAgIHBsYWNlaG9sZGVyOiAnU2VhcmNoIGl0ZW1zJywgdmFsdWU6IGZpbHRlci5xdWVyeSxcbiAgICBvblNlYXJjaDogKHEpID0+IHtcbiAgICAgIGZpbHRlci5xdWVyeSA9IHE7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIHVpLmRyb3Bkb3duKGJhciwge1xuICAgIGxhYmVsOiAnS2luZCcsIGNvbXBhY3Q6IHRydWUsIHZhbHVlOiBmaWx0ZXIua2luZCxcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2FsbCcsIHRleHQ6ICdBbGwga2luZHMnIH0sIHsgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGVzJyB9LCB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rcycgfV0sXG4gICAgb25DaGFuZ2U6IChraW5kKSA9PiB7XG4gICAgICBmaWx0ZXIua2luZCA9IGtpbmQ7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIHVpLnNlZ21lbnRlZChiYXIsIHtcbiAgICBsYWJlbDogJ1ZpZXc6JywgdmFsdWU6IGZpbHRlci5sYXlvdXQsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdsaXN0JywgdGV4dDogJ0xpc3QnIH0sIHsgdmFsdWU6ICd0YWJsZScsIHRleHQ6ICdUYWJsZScgfV0sXG4gICAgb25DaGFuZ2U6IChsYXlvdXQpID0+IHtcbiAgICAgIGZpbHRlci5sYXlvdXQgPSBsYXlvdXQ7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIGBoZWwtdG9vbGJhci1lbmRgIHB1c2hlcyBhIGJ1dHRvbiB0byB0aGUgZmFyIGVuZCBvZiBhIHRvb2xiYXIuXG4gIHVpLmJ1dHRvbihiYXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSkuZWwuY2xhc3NMaXN0LmFkZCgnaGVsLXRvb2xiYXItZW5kJyk7XG5cbiAgY29uc3QgbGlzdCA9IGVsLmNyZWF0ZURpdigpO1xuICBjb25zdCBkcmF3ID0gKCk6IHZvaWQgPT4ge1xuICAgIGxpc3QuZW1wdHkoKTtcbiAgICBjb25zdCBxID0gZmlsdGVyLnF1ZXJ5LnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkubmFtZS50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEpICYmIChmaWx0ZXIua2luZCA9PT0gJ2FsbCcgfHwgaS5raW5kID09PSBmaWx0ZXIua2luZCkpO1xuICAgIGlmICghaXRlbXMubGVuZ3RoKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKGxpc3QsIHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCA/ICdObyBpdGVtcyBtYXRjaC4nIDogJ05vIGl0ZW1zIHlldC4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGZpbHRlci5sYXlvdXQgPT09ICd0YWJsZScpIGl0ZW1UYWJsZShsaXN0LCBwbHVnaW4sIGl0ZW1zKTtcbiAgICBlbHNlIGRyYXdHcm91cHMobGlzdCwgcGx1Z2luLCBpdGVtcyk7XG4gIH07XG4gIGRyYXcoKTtcbn1cblxuZnVuY3Rpb24gZHJhd0dyb3VwcyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtczogSXRlbVtdKTogdm9pZCB7XG4gIGNvbnN0IGRldGFpbGVkID0gcGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJztcbiAgZm9yIChjb25zdCBzdGF0dXMgb2YgU1RBVFVTRVMpIHtcbiAgICBjb25zdCByb3dzID0gaXRlbXMuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzLmlkKTtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSBjb250aW51ZTtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogc3RhdHVzLnRleHQsIGNvdW50OiByb3dzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2Ygcm93cykge1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICAgIHRpdGxlOiBpdGVtLm5hbWUsXG4gICAgICAgIGRvdDogeyB0b25lOiBzdGF0dXNPZihpdGVtKS50b25lLCBsYWJlbDogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB0YWc6IGl0ZW0ucGlubmVkID8gJ1Bpbm5lZCcgOiB1bmRlZmluZWQsXG4gICAgICAgIG1ldGE6IGl0ZW0ua2luZCxcbiAgICAgICAgLy8gVGhlIGRldGFpbGVkIGRlbnNpdHkgYWRkcyBhIHNlY29uZCBsaW5lIGFuZCBhIGxpbmUgb2YgY2hpcHMuXG4gICAgICAgIHN1YjogZGV0YWlsZWQgPyBgJHtzdGF0dXNPZihpdGVtKS50ZXh0fSBcdTAwQjcgYWRkZWQgZnJvbSB0aGUgc2FtcGxlYCA6IHVuZGVmaW5lZCxcbiAgICAgICAgY2hpcHM6IGRldGFpbGVkICYmIGl0ZW0ucGlubmVkID8gW3sgdGV4dDogJ3Bpbm5lZCcsIHRvbmU6ICdhY2NlbnQnIH0sIGl0ZW0ua2luZF0gOiB1bmRlZmluZWQsXG4gICAgICAgIGFjdGlvbnM6IFt7IGljb246ICdwZW5jaWwnLCBsYWJlbDogJ1JlbmFtZScsIGlkOiAncmVuYW1lJywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4ucmVuYW1lKGl0ZW0pIH1dLFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSksXG4gICAgICAgIG1lbnU6ICgpID0+IGl0ZW1NZW51KHBsdWdpbiwgaXRlbSksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBQYXJ0cyB0aGF0IHRlbGwgdGhlIHVzZXIgaG93IHRoaW5ncyBzdGFuZDogbWVzc2FnZXMsIGxhYmVscywgcmVhZGluZ3MsIGFuZCB3aGF0IHRvIHNob3cgd2l0aCBub3RoaW5nIHRvIHNob3cuXG5pbXBvcnQgeyB1aSwgdHlwZSBUb25lIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQgfSBmcm9tICcuLi9kYXRhJztcblxuY29uc3QgVE9ORVM6IFRvbmVbXSA9IFsnZGVmYXVsdCcsICdhY2NlbnQnLCAnc3VjY2VzcycsICd3YXJuaW5nJywgJ2RhbmdlciddO1xuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1N0YXR1cyhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgdWkuaGVybyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSGVybycpLCB7XG4gICAgdGl0bGU6ICdQbGFuIHlvdXIgZ2FyZGVuJyxcbiAgICBsZWFkOiAnQmVkcywgc2VlZHMgYW5kIGEgY2FsZW5kYXIsIGZyb20geW91ciBub3Rlcy4nLFxuICAgIGFjdGlvbnM6IFt7IHRleHQ6ICdHZXQgc3RhcnRlZCcsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0dldCBzdGFydGVkJykgfSwgeyB0ZXh0OiAnU2VlIHByaWNpbmcnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnU2VlIHByaWNpbmcnKSB9XSxcbiAgfSk7XG5cbiAgY29uc3QgY2FsbG91dHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FsbG91dHMnKTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdJdGVtcyBhcmUgc2F2ZWQgaW4gdGhpcyBwcm9qZWN0LicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2FjY2VudCcsIHRleHQ6ICcyIGl0ZW1zIGFyZSB3YWl0aW5nIGZvciB5b3UuJywgYWN0aW9uOiB7IHRleHQ6ICdSZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnTm90aGluZyB0byByZXZpZXcuJykgfSB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnc3VjY2VzcycsIHRleHQ6ICdFdmVyeXRoaW5nIGlzIHVwIHRvIGRhdGUuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnd2FybmluZycsIHRleHQ6ICdUaGlzIGxpbmsgaGFzIG5vdCBiZWVuIGNoZWNrZWQgZm9yIGEgbW9udGguJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnZGFuZ2VyJywgdGV4dDogJ0NvdWxkIG5vdCByZWFjaCB0aGUgc2VydmVyLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2FjY2VudCcsIHNvbGlkOiB0cnVlLCB0ZXh0OiAnQW4gYWdlbnQgaXMgd2FpdGluZyBvbiB5b3UuJyB9KTtcblxuICAvLyBBIHNldHRpbmdzIHJvdydzIGNvbnRyb2wgYXJlYSBsYXlzIHNtYWxsIHRoaW5ncyBvdXQgc2lkZSBieSBzaWRlLiAoYHVpLnRvb2xiYXJgIGlzIGZvciBjb250cm9scy4pXG4gIGNvbnN0IGxhYmVscyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCYWRnZXMsIGRvdHMsIGNvdW50cywgY2hpcHMsIGF2YXRhcnMsIHN3YXRjaGVzIGFuZCBhIFFSIGNvZGUnKTtcbiAgY29uc3Qgcm93ID0gKG5hbWU6IHN0cmluZykgPT4gbmV3IHVpLnNldHRpbmdzLnJvdyhsYWJlbHMpLnNldE5hbWUobmFtZSkuY29udHJvbEVsO1xuICB1aS5zZXR0aW5ncy50aXAobmV3IHVpLnNldHRpbmdzLnJvdyhsYWJlbHMpLnNldE5hbWUoJ1JvdyB3aXRoIGEgdGlwJykuc2V0RGVzYygnT25seSB0aGUgc2hvcnQgbGluZSBzaG93cy4nKS5uYW1lRWwsICdMb25nIGRldGFpbCBnb2VzIGluIHRoaXMgaW5mbyBpY29uLicpO1xuICBjb25zdCBiYWRnZXMgPSByb3coJ0JhZGdlcycpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLmJhZGdlKGJhZGdlcywgdG9uZSwgdG9uZSk7XG4gIGNvbnN0IGRvdHMgPSByb3coJ1N0YXR1cyBkb3RzJyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuc3RhdHVzRG90KGRvdHMsIHRvbmUsIHRvbmUpO1xuICB1aS5zdGF0dXNEb3QoZG90cywgJ3dhcm5pbmcnLCAnV2FpdGluZyBmb3IgeW91JywgeyBwdWxzZTogdHJ1ZSB9KTtcbiAgY29uc3Qgd29yZHMgPSByb3coJ1N0YXR1cyB0ZXh0Jyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuc3RhdHVzVGV4dCh3b3JkcywgdG9uZSwgdG9uZSk7XG4gIGNvbnN0IGNvdW50cyA9IHJvdygnQ291bnRzJyk7XG4gIHVpLmNvdW50QmFkZ2UoY291bnRzLCAzLCB7IGxhYmVsOiAndW5yZWFkJyB9KTtcbiAgdWkuY291bnRCYWRnZShjb3VudHMsIDEyLCB7IGxhYmVsOiAnd2FpdGluZycsIHRvbmU6ICdkYW5nZXInLCBpY29uOiAnY2lyY2xlLWhlbHAnIH0pO1xuICBjb25zdCBjaGlwcyA9IHJvdygnQ2hpcHMnKTtcbiAgdWkuY2hpcChjaGlwcywgJ3Byb2plY3QnKTtcbiAgdWkuY2hpcChjaGlwcywgJ2RyYWZ0JywgeyB0b25lOiAnYWNjZW50Jywgb25SZW1vdmU6ICgpID0+IHt9IH0pO1xuICB1aS5jaGlwKGNoaXBzLCAnYnJva2VuJywgeyB0b25lOiAnZGFuZ2VyJyB9KTtcbiAgY29uc3QgcGVvcGxlID0gcm93KCdBdmF0YXJzJyk7XG4gIGZvciAoY29uc3Qgc2l6ZSBvZiBbJ3NtYWxsJywgJ21lZGl1bScsICdsYXJnZSddIGFzIGNvbnN0KSB1aS5hdmF0YXIocGVvcGxlLCB7IHRleHQ6ICdBZGEgTG92ZWxhY2UnLCBzaXplIH0pO1xuICB1aS5hdmF0YXIocGVvcGxlLCB7IHRleHQ6ICcrMycgfSk7XG4gIGNvbnN0IHZhbHVlcyA9IHJvdygnU3dhdGNoZXMnKTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnY29sb3InLCB2YWx1ZTogJ3ZhcigtLWludGVyYWN0aXZlLWFjY2VudCknLCBsYWJlbDogJy0taW50ZXJhY3RpdmUtYWNjZW50JyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAncmFkaXVzJywgdmFsdWU6ICd2YXIoLS1yYWRpdXMtbSknLCBsYWJlbDogJy0tcmFkaXVzLW0nIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdzaGFkb3cnLCB2YWx1ZTogJ3ZhcigtLXNoYWRvdy1zKScsIGxhYmVsOiAnLS1zaGFkb3ctcycgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3NpemUnLCB2YWx1ZTogJ3ZhcigtLXNpemUtNC02KScsIGxhYmVsOiAnLS1zaXplLTQtNicgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ2ZvbnQtZmFtaWx5JywgdmFsdWU6ICd2YXIoLS1mb250LW1vbm9zcGFjZSknLCBsYWJlbDogJy0tZm9udC1tb25vc3BhY2UnIH0pO1xuICAvLyBBIEhlbGVuaXRlIGZyb20gYmVmb3JlIHRoaXMgcGFydCBkb2VzIG5vdCBoYXZlIGl0LlxuICBpZiAodWkucXJDb2RlKSB1aS5xckNvZGUocm93KCdRUiBjb2RlJyksIHsgdGV4dDogJ2h0dHBzOi8vaGVsZW5pdGUuYXBwJywgbGFiZWw6ICdPcGVuIGhlbGVuaXRlLmFwcCBvbiB5b3VyIHBob25lJyB9KTtcblxuICBjb25zdCByZWFkaW5ncyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNZXRlcnMnKTtcbiAgLy8gT25lIHRvIGEgcm93LCBzbyB0aGF0IHRoZXkgZml0IGluIGEgbmFycm93IHBhbmUuXG4gIGNvbnN0IGlubGluZSA9IChuYW1lOiBzdHJpbmcpID0+IG5ldyB1aS5zZXR0aW5ncy5yb3cocmVhZGluZ3MpLnNldE5hbWUobmFtZSkuY29udHJvbEVsO1xuICB1aS5tZXRlcihpbmxpbmUoJ0lubGluZScpLCB7IGxhYmVsOiAnU3RvcmFnZScsIHZhbHVlOiAzMCwgdGV4dDogJzMwJScsIHRvbmU6ICdzdWNjZXNzJyB9KTtcbiAgdWkubWV0ZXIoaW5saW5lKCdJbmxpbmUsIG5lYXJseSBmdWxsJyksIHsgbGFiZWw6ICdRdW90YScsIHZhbHVlOiA3NSwgdGV4dDogJzc1JScsIHRvbmU6ICd3YXJuaW5nJyB9KTtcbiAgdWkubWV0ZXIocmVhZGluZ3MsIHsgbGF5b3V0OiAnc3RhY2tlZCcsIGxhYmVsOiAnTW9udGhseSBidWRnZXQnLCB2YWx1ZTogOTYsIHRleHQ6ICckNDggb2YgJDUwJywgc3ViOiAncmVzZXRzIGluIDMgZGF5cycsIHRvbmU6ICdkYW5nZXInIH0pO1xuXG4gIGNvbnN0IGFkZGVkID0gWzIsIDUsIDMsIDAsIDYsIDgsIDQsIDcsIDEsIDldLm1hcCgodmFsdWUsIGkpID0+ICh7IGRheTogYE5vdiAke2kgKyAxMn1gLCB2YWx1ZSB9KSk7XG4gIGNvbnN0IGNoYXJ0ID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0JhciBjaGFydCcpO1xuICB1aS5iYXJDaGFydChjaGFydCwge1xuICAgIGxhYmVsOiAnSXRlbXMgYWRkZWQgcGVyIGRheScsXG4gICAgYnVja2V0czogYWRkZWQubWFwKCh7IGRheSwgdmFsdWUgfSkgPT4gKHsga2V5OiBkYXksIHZhbHVlLCB0aXRsZTogYCR7ZGF5fTogJHtjb3VudCh2YWx1ZSwgJ2l0ZW0nKX1gIH0pKSxcbiAgfSk7XG4gIC8vIEEgY2hhcnQgaXMgcmVhZCBhcyBvbmUgaW1hZ2U6IHB1dCB0aGUgZmlndXJlcyB0aGF0IG1hdHRlciBpbiB0ZXh0IGJlc2lkZSBpdC5cbiAgY29uc3QgbW9zdCA9IGFkZGVkLnJlZHVjZSgoYSwgYikgPT4gKGIudmFsdWUgPiBhLnZhbHVlID8gYiA6IGEpKTtcbiAgY29uc3QgdG90YWwgPSBhZGRlZC5yZWR1Y2UoKHN1bSwgZCkgPT4gc3VtICsgZC52YWx1ZSwgMCk7XG4gIHVpLnN0YXR1c1RleHQoY2hhcnQsIGAke2NvdW50KHRvdGFsLCAnaXRlbScpfSBhZGRlZDsgdGhlIG1vc3QsICR7bW9zdC52YWx1ZX0sIG9uICR7bW9zdC5kYXl9LmApO1xuXG4gIGNvbnN0IHdhaXRpbmcgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTG9hZGluZycpO1xuICB1aS5sb2FkaW5nU3RhdGUod2FpdGluZywgJ0xvYWRpbmcgaXRlbXNcdTIwMjYnKTtcbiAgdWkubG9hZGluZ1N0YXRlKHdhaXRpbmcsICdJbXBvcnRpbmcnLCB7IHByb2dyZXNzOiAwLjQgfSk7XG4gIC8vIEEgdmlldyB0aGF0IHJlZHJhd3Mgd2hpbGUgaXQgd2FpdHMga2VlcHMgb25lIGxpbmUsIHNvIHRoZSBkZWxheSBiZWZvcmUgaXQgc2hvd3MgaXMgbm90IHN0YXJ0ZWQgYWdhaW4uXG4gIHVpLmxvYWRpbmdMaW5lKCkuZHJhdyh3YWl0aW5nLCAnUmVhZGluZyBpdGVtc1x1MjAyNicpO1xuXG4gIHVpLmVtcHR5U3RhdGUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0VtcHR5IHN0YXRlJyksICdObyBpdGVtcyB5ZXQuJyk7XG4gIHVpLmVycm9yU3RhdGUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0Vycm9yIHN0YXRlJyksICdDb3VsZCBub3QgbG9hZCB0aGUgaXRlbXMuJywgKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1RyeWluZyBhZ2Fpbi4nKSk7XG4gIGNvbnN0IHNtYWxsID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0lubGluZSBzdGF0ZXMsIGZvciBhIHNldHRpbmdzIGxpc3QnKTtcbiAgdWkuZW1wdHlTdGF0ZShzbWFsbCwgJ05vIGFjY291bnRzIHlldC4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICB1aS5lcnJvclN0YXRlKHNtYWxsLCAnQ291bGQgbm90IGNvbm5lY3QuJywgKCkgPT4ge30sIHsgdmFyaWFudDogJ2lubGluZScsIHJldHJ5TGFiZWw6ICdSZWNvbm5lY3QnIH0pO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBR0EsSUFBQUEsbUJBQXVCO0FBR3ZCLElBQUFDLG9CQUEwQzs7O0FDa0JuQyxJQUFNLFdBQW1GO0FBQUEsRUFDOUYsRUFBRSxJQUFJLFFBQVEsTUFBTSxTQUFTLE1BQU0sVUFBVTtBQUFBLEVBQzdDLEVBQUUsSUFBSSxTQUFTLE1BQU0sU0FBUyxNQUFNLFNBQVM7QUFBQSxFQUM3QyxFQUFFLElBQUksUUFBUSxNQUFNLFFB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QUFRLE9BQU8sS0FBSztBQUFBLE1BQU0sUUFBUTtBQUFBLE1BQy9ELFVBQVUsQ0FBQyxNQUFPLEVBQUUsS0FBSyxJQUFJLE9BQU87QUFBQSxJQUN0QyxDQUFDO0FBQ0QsUUFBSSxTQUFTLEtBQU07QUFDbkIsU0FBSyxPQUFPLEtBQUssS0FBSztBQUN0QixVQUFNLEtBQUssS0FBSztBQUFBLEVBQ2xCO0FBQUEsRUFFQSxNQUFNLE9BQU8sTUFBMkI7QUFDdEMsU0FBSyxLQUFLLFFBQVEsS0FBSyxLQUFLLE1BQU0sT0FBTyxDQUFDLE1BQU0sRUFBRSxPQUFPLEtBQUssRUFBRTtBQUNoRSxVQUFNLEtBQUssS0FBSztBQUNoQix5QkFBRyxPQUFPLFdBQVcsS0FBSyxJQUFJLElBQUksRUFBRSxNQUFNLFVBQVUsQ0FBQztBQUFBLEVBQ3ZEO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJjb3VudCIsICJjYXJkIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgIm5hbWUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSJdCn0K
