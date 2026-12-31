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
  import_helenite4.ui.threadText(room.message({ side: "end", author: "You", face: { text: "You" }, meta: "9:40 AM" }).body, "Keep the old page until this is done.");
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG4gIC8qKiBXaGVyZSB0aGUgZmxvYXRpbmcgYnV0dG9uJ3MgdGFiIHN0YW5kcyBhbG9uZyB0aGUgZWRnZS4gKi9cbiAgdGFiQXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gICAgdGFiQXQ6IHMudGFiQXQsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgY29uc3QgbGluZXMgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1R3by1saW5lIHJvd3MnKVxuICAgICAgLnNldERlc2MoJ1Nob3cgZGV0YWlscyB1bmRlciBlYWNoIGl0ZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJykub25DaGFuZ2UoKG9uKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLmRlbnNpdHkgPSBvbiA/ICdkZXRhaWxlZCcgOiAnY29tcGFjdCc7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pKTtcbiAgICAvLyBOYW1lcyB0aGUgc2F2ZWQga2V5LCBzbyBhIHByb2plY3QgbWF5IHNldCB0aGlzIHJvdyBmb3IgaXRzZWxmLlxuICAgIHVpLnNldHRpbmdzLnNhdmVzKGxpbmVzLCBwbHVnaW4sICdkZW5zaXR5JywgJ2NvbXBhY3QnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1N5bmMnKVxuICAgICAgLnNldERlc2MoJ05vdCBhdmFpbGFibGUgaW4gdGhpcyBzYW1wbGUuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb24oJ29mZicsICdPZmYnKSlcbiAgICAgIC5zZXREaXNhYmxlZCh0cnVlKTtcblxuICAgIGNvbnN0IGFjY2VzcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBY2Nlc3MnLCB7IGRlc2M6ICdEZW1vIHZhbHVlczogbm90aGluZyBpcyBzaGFyZWQuJyB9KTtcbiAgICBjb25zdCBjYXJkID0gdWkuc2V0dGluZ3MuY2FyZChhY2Nlc3MsIHsgbmFtZTogJ0l0ZW0gc3luYycsIGRlc2M6ICdzYW1wbGUnLCBpY29uOiAncmVmcmVzaC1jdycsIHN0YXR1czogeyB0ZXh0OiAnTm90IGNvbm5lY3RlZCcsIHRvbmU6ICd3YXJuaW5nJyB9IH0pO1xuICAgIHVpLmFjdGlvbihjYXJkLmhlYWQuY29udHJvbEVsLCAncmVjb25uZWN0JywgeyBvbkNsaWNrOiAoKSA9PiBjYXJkLnNldFN0YXR1cyh7IHRleHQ6ICdDb25uZWN0ZWQnLCB0b25lOiAnc3VjY2VzcycgfSkgfSk7XG4gICAgdWkuc2V0dGluZ3MudmF1bHRTY29wZShjYXJkLmJvZHksIHtcbiAgICAgIHZhbHVlOiBwbHVnaW4uZGF0YS5zY29wZSxcbiAgICAgIHZhdWx0czogW3sgaWQ6ICd3b3JrJywgbmFtZTogJ1dvcmsnIH0sIHsgaWQ6ICdub3RlcycsIG5hbWU6ICdOb3RlcycgfSwgeyBpZDogJ29sZCcsIG5hbWU6ICdBcmNoaXZlJywgZGlzYWJsZWQ6ICdDbG9zZWQgcHJvamVjdCcgfV0sXG4gICAgICBjb25maXJtQWxsOiAoKSA9PiB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnQWxsb3cgYWxsIHByb2plY3RzJywgbWVzc2FnZTogJ0xldCBldmVyeSBwcm9qZWN0IHVzZSBpdGVtIHN5bmM/JywgYWN0aW9uOiAnQWxsb3cgYWxsJyB9KSxcbiAgICAgIG9uQ2hhbmdlOiAoc2NvcGUpID0+IHtcbiAgICAgICAgcGx1Z2luLmRhdGEuc2NvcGUgPSBzY29wZTtcbiAgICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyUHJvamVjdHModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Byb2plY3RzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2F2ZWQuJyB9KSk7XG4gIH1cblxuICAvKiogVGhlIHR3byBwYXJ0cyB0aGF0IHNheSB3aGljaCBwcm9qZWN0LiBgPy5gOiBhIEhlbGVuaXRlIGZyb20gYmVmb3JlIERlY2VtYmVyIDIwMjYgZG9lcyBub3QgaGF2ZSB0aGVtLiAqL1xuICBwcml2YXRlIHJlbmRlclByb2plY3RzKHJvd3M6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgZmlsdGVyID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyb3dzKS5zZXROYW1lKCdQcm9qZWN0IGZpbHRlcicpLnNldERlc2MoJ0ZpcnN0IGluIHRoZSBoZWFkZXIgb2YgYSBwYWdlIHRoYXQgaG9sZHMgbW9yZSB0aGFuIG9uZSBwcm9qZWN0LicpO1xuICAgIGNvbnN0IGRyYXdGaWx0ZXIgPSAodmFsdWU6ICd0aGlzJyB8ICdhbGwnKTogdm9pZCA9PiB7XG4gICAgICBmaWx0ZXIuY29udHJvbEVsLmVtcHR5KCk7XG4gICAgICB1aS5wcm9qZWN0RmlsdGVyPy4oZmlsdGVyLmNvbnRyb2xFbCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgdmFsdWUsIG9uQ2hhbmdlOiBkcmF3RmlsdGVyIH0pO1xuICAgIH07XG4gICAgZHJhd0ZpbHRlcigndGhpcycpO1xuXG4gICAgLy8gQSBwbHVnaW4ncyBvd24gc2V0dGluZ3MgbmVlZCBubyBjb2RlIGZvciB0aGlzOiB0YWcgdGhlaXIga2V5cyBpbiB0aGUgbWFuaWZlc3QncyBgaGVsZW5pdGUuc2V0dGluZ3NgLlxuICAgIGNvbnN0IHNvcnQgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpXG4gICAgICAuc2V0TmFtZSgnU29ydCBieScpXG4gICAgICAuc2V0RGVzYygnVGhlIGZvbGRlciBpY29uIHNldHMgdGhpcyByb3cgZm9yIG9uZSBwcm9qZWN0IG9ubHkuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKHsgbmFtZTogJ05hbWUnLCBkdWU6ICdEdWUgZGF0ZScgfSkpO1xuICAgIGNvbnN0IGhlcmUgPSB1aS5zZXR0aW5ncy5vbmx5SGVyZT8uKHNvcnQsIHsgcHJvamVjdDogJ0dhcmRlbicsIG9uOiB0cnVlLCBhbGw6ICdOYW1lJywgb25DaGFuZ2U6IChvbikgPT4gaGVyZT8udXBkYXRlKHsgb24sIGFsbDogJ05hbWUnIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJJdGVtcyhwYWdlOiBIVE1MRWxlbWVudCwgb25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBOb3RoaW5nIGVsc2UgcmVkcmF3cyB0aGUgdGFibGU6IGFmdGVyIGEgZGVsZXRlIGl0IHRha2VzIHRoZSBuZXcgcm93cywgYW5kIHRoZSBzdWItcGFnZSBzdGF5cyBvcGVuLlxuICAgIGNvbnN0IHRhYmxlID0gaXRlbVRhYmxlKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLnBsdWdpbi5kYXRhLml0ZW1zLCAoKSA9PiB7XG4gICAgICB0YWJsZS5zZXRSb3dzKHRoaXMucGx1Z2luLmRhdGEuaXRlbXMpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgbW9yZSB0aGFuIG9uZSBwYWdlIGRyYXdzIGZvciBhbiBpdGVtOiBpdHMgdGFibGUsIGl0cyBtZW51IGFuZCBpdHMgZGV0YWlscyBkaWFsb2cuXG5pbXBvcnQgeyB1aSwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuLyoqIGBvblJlbW92ZWRgIHJ1bnMgYWZ0ZXIgYSBkZWxldGUsIGZvciBhIHRhYmxlIHRoYXQgbm90aGluZyBlbHNlIHJlZHJhd3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRhYmxlKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIHJvd3M6IEl0ZW1bXSwgb25SZW1vdmVkPzogKCkgPT4gdm9pZCkge1xuICByZXR1cm4gdWkudGFibGU8SXRlbT4oZWwsIHtcbiAgICBjb2x1bW5zOiBbXG4gICAgICB7IGtleTogJ25hbWUnLCB0aXRsZTogJ05hbWUnLCBjZWxsOiAocikgPT4gci5uYW1lIH0sXG4gICAgICB7IGtleTogJ2tpbmQnLCB0aXRsZTogJ0tpbmQnLCBmaXQ6IHRydWUsIGNlbGw6IChyLCB0ZCkgPT4gdm9pZCB1aS5iYWRnZSh0ZCwgci5raW5kKSB9LFxuICAgICAgeyBrZXk6ICdzdGF0dXMnLCB0aXRsZTogJ1N0YXR1cycsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQodGQsIHN0YXR1c09mKHIpLnRleHQsIHN0YXR1c09mKHIpLnRvbmUpIH0sXG4gICAgXSxcbiAgICByb3dzLFxuICAgIGVtcHR5OiAnTm8gaXRlbXMgeWV0LicsXG4gICAgLy8gYGRlbGV0ZWAgYXNrcyBiZWZvcmUgaXQgcnVucywgbmFtaW5nIHRoZSBpdGVtLlxuICAgIGFjdGlvbnM6IChyLCBjZWxsKSA9PiB2b2lkIHVpLmFjdGlvbihjZWxsLCAnZGVsZXRlJywge1xuICAgICAgYXBwOiBwbHVnaW4uYXBwLCBzdWJqZWN0OiByLm5hbWUsXG4gICAgICBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5yZW1vdmUocik7XG4gICAgICAgIG9uUmVtb3ZlZD8uKCk7XG4gICAgICB9LFxuICAgIH0pLFxuICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1NZW51KHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdPcGVuJywgaWNvbjogJ3BhbmVsLXJpZ2h0LW9wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSkgfSxcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIC4uLlNUQVRVU0VTLm1hcCgocykgPT4gKHsgdGl0bGU6IHMudGV4dCwgY2hlY2tlZDogaXRlbS5zdGF0dXMgPT09IHMuaWQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgcy5pZCkgfSkpLFxuICAgICdzZXBhcmF0b3InLFxuICAgIHtcbiAgICAgIHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0ocGx1Z2luLmFwcCwge1xuICAgICAgICB0aXRsZTogYERlbGV0ZSAke2l0ZW0ubmFtZX1gLCBtZXNzYWdlOiBgRGVsZXRlICR7aXRlbS5uYW1lfT8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBwbHVnaW4ucmVtb3ZlKGl0ZW0pLFxuICAgICAgfSksXG4gICAgfSxcbiAgXTtcbn1cblxuLyoqIEEgZGlhbG9nIHdpdGggdGhlIGNvbnRlbnQgb24gdGhlIGxlZnQgYW5kIGl0cyBwcm9wZXJ0aWVzIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvcGVuSXRlbShwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbTogSXRlbSk6IFByb21pc2U8dW5rbm93bj4ge1xuICBsZXQgbmFtZSA9IGl0ZW0ubmFtZTtcbiAgcmV0dXJuIHVpLmRpYWxvZyhwbHVnaW4uYXBwLCB7XG4gICAgdGl0bGU6ICdFZGl0IGl0ZW0nLFxuICAgIHdpZHRoOiAnd2lkZScsXG4gICAgcmVuZGVyOiAoYm9keSwgY3R4KSA9PiB7XG4gICAgICBjb25zdCB7IG1haW4sIHNpZGUgfSA9IGN0eC5zaWRlUGFuZWwoKTtcbiAgICAgIHVpLnRleHRJbnB1dCh1aS5maWVsZChtYWluLCB7IGxhYmVsOiAnTmFtZScsIGZpbGw6IHRydWUgfSkuY29udHJvbCwgeyB2YWx1ZTogbmFtZSwgb25JbnB1dDogKHYpID0+IChuYW1lID0gdikgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgICAgIHsga2V5OiAnS2luZCcsIHZhbHVlOiBpdGVtLmtpbmQgfSxcbiAgICAgICAgeyBrZXk6ICdTdGF0dXMnLCB2YWx1ZTogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB7IGtleTogJ1Bpbm5lZCcsIHZhbHVlOiBpdGVtLnBpbm5lZCA/ICdZZXMnIDogJ05vJyB9LFxuICAgICAgXSk7XG4gICAgfSxcbiAgICBhY3Rpb25zOiBbe1xuICAgICAgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jIChjdHgpID0+IHtcbiAgICAgICAgaWYgKCFuYW1lLnRyaW0oKSkgdGhyb3cgbmV3IEVycm9yKCdFbnRlciBhIG5hbWUuJyk7XG4gICAgICAgIGl0ZW0ubmFtZSA9IG5hbWUudHJpbSgpO1xuICAgICAgICBhd2FpdCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgICBjdHguY2xvc2UobnVsbCk7XG4gICAgICB9LFxuICAgIH1dLFxuICB9KTtcbn1cbiIsICIvLyBUaGUgXCJEZXNpZ24tc3lzdGVtIHBhcnRzXCIgdGFiOiBhIHBhbmUgaGVhZGVyLCB0YWJzLCBhbmQgb25lIHBhZ2UgcGVyIHRhYi5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBQYW5lV2F0Y2gsIHR5cGUgVGFic0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgZHJhd0JvYXJkLCBkcmF3Qm9hcmRMaXN0IH0gZnJvbSAnLi9wYWdlcy9ib2FyZCc7XG5pbXBvcnQgeyBkcmF3Q2FyZHMgfSBmcm9tICcuL3BhZ2VzL2NhcmRzJztcbmltcG9ydCB7IGRyYXdEaWFsb2dzIH0gZnJvbSAnLi9wYWdlcy9kaWFsb2dzJztcbmltcG9ydCB7IGRyYXdJbnB1dHMgfSBmcm9tICcuL3BhZ2VzL2lucHV0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbXMsIHR5cGUgSXRlbUZpbHRlciB9IGZyb20gJy4vcGFnZXMvaXRlbXMnO1xuaW1wb3J0IHsgZHJhd1N0YXR1cyB9IGZyb20gJy4vcGFnZXMvc3RhdHVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzYW1wbGUtZGVzaWduLXN5c3RlbSc7XG5cbmV4cG9ydCBjb25zdCBQQUdFUyA9IFtcbiAgeyBpZDogJ2l0ZW1zJywgdGV4dDogJ0l0ZW1zJyB9LFxuICB7IGlkOiAnYm9hcmQnLCB0ZXh0OiAnQm9hcmQnIH0sXG4gIHsgaWQ6ICdpbnB1dHMnLCB0ZXh0OiAnSW5wdXRzJyB9LFxuICB7IGlkOiAnc3RhdHVzJywgdGV4dDogJ1N0YXR1cycgfSxcbiAgeyBpZDogJ2NhcmRzJywgdGV4dDogJ0NhcmRzJyB9LFxuICB7IGlkOiAnZGlhbG9ncycsIHRleHQ6ICdEaWFsb2dzJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFnZUlkID0gKHR5cGVvZiBQQUdFUylbbnVtYmVyXVsnaWQnXTtcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHBhZ2U6IFBhZ2VJZCA9ICdpdGVtcyc7XG4gIHByaXZhdGUgdGFiczogVGFic0hhbmRsZTxQYWdlSWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhbGUgPSBmYWxzZTtcbiAgLyoqIEZyZWVzIHdoYXQgdGhlIGRyYXduIHBhZ2UgaG9sZHMuICovXG4gIHByaXZhdGUgbGVhdmVQYWdlID0gKCkgPT4ge307XG4gIC8qKiBLZXB0IGhlcmUgc28gYSByZWRyYXcgYWZ0ZXIgYSBzYXZlIGRvZXMgbm90IGxvc2UgdGhlIHNlYXJjaCBvciB0aGUgbGF5b3V0LiAqL1xuICBwcml2YXRlIGZpbHRlcjogSXRlbUZpbHRlciA9IHsgcXVlcnk6ICcnLCBraW5kOiAnYWxsJywgbGF5b3V0OiAnbGlzdCcgfTtcbiAgLyoqIFdoaWNoIHBhbmUgdGhlIHZpZXcgaXMgaW46IHRoZSBCb2FyZCBwYWdlIGlzIGEgbGlzdCBpbiBhIHNpZGUgcGFuZWwgb3IgYSBuYXJyb3cgcGFuZS4gKi9cbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0Rlc2lnbi1zeXN0ZW0gcGFydHMnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29tcG9uZW50JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMudGFicyA9IHVpLnRhYnM8UGFnZUlkPih0aGlzLmNvbnRlbnRFbCwge1xuICAgICAgdGFiczogUEFHRVMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucGFnZSA9IGlkO1xuICAgICAgICB0aGlzLmRyYXdQYWdlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIC8vIE9ubHkgdGhlIHBhZ2UgdGhhdCBoYXMgYSBzZWNvbmQgZGVzaWduIGlzIHJlZHJhd24sIHNvIHdoYXQgd2FzIHR5cGVkIG9uIGFub3RoZXIgcGFnZSBzdGF5cy5cbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSB0aGlzLmRyYXdQYWdlKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLndhdGNoPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5sZWF2ZVBhZ2UoKSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogQ2FsbGVkIGFmdGVyIHRoZSB0YWIgaXMgbW92ZWQsIGFtb25nIG90aGVyIHJlc2l6ZXMuICovXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoYXQgc2hvd3MgdGhlIHBsdWdpbidzIGRhdGEsIGFmdGVyIGEgZHJhZyBpZiBvbmUgaXMgdW5kZXIgd2F5LiBUaGUgSW5wdXRzIGFuZCBEaWFsb2dzIHBhZ2VzIGhvbGQgd2hhdCB0aGUgdXNlciB0eXBlZCBvciBvcGVuZWQsIHNvIHRoZXkgYXJlIGxlZnQgYWxvbmUuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmcpIHtcbiAgICAgIHRoaXMuc3RhbGUgPSB0cnVlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRyYXdIZWFkZXIoKTtcbiAgICB0aGlzLnRhYnM/LnNldEJhZGdlKCdpdGVtcycsIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKTtcbiAgICAvLyBSaWdodCBhZnRlciBvcGVuaW5nIHRoZXJlIGlzIG5vIHBhZ2UgeWV0LlxuICAgIGNvbnN0IGtlZXBzID0gdGhpcy5wYWdlID09PSAnaW5wdXRzJyB8fCB0aGlzLnBhZ2UgPT09ICdkaWFsb2dzJztcbiAgICBpZiAoIWtlZXBzIHx8ICF0aGlzLnRhYnM/LmVsLm5leHRFbGVtZW50U2libGluZykgdGhpcy5kcmF3UGFnZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBob2xkKGRyYWdnaW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZyA9IGRyYWdnaW5nO1xuICAgIGlmIChkcmFnZ2luZyB8fCAhdGhpcy5zdGFsZSkgcmV0dXJuO1xuICAgIHRoaXMuc3RhbGUgPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmhlYWRlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5oZWFkZXIgPSB1aS5wYW5lSGVhZGVyKHRoaXMuY29udGVudEVsLCBbXG4gICAgICB7IGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgaXRlbScsIGlkOiAnYWRkJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnBsdWdpbi5hZGRJdGVtKCkgfSxcbiAgICAgIC8vIE9uZSBsaW5lIG9yIHR3byBwZXIgcm93LiBUaGUgaGVhZGVyIGlzIHJlYnVpbHQgb24gYSBjaGFuZ2UsIHNvIHRoZSBpY29uIGZvbGxvd3MuXG4gICAgICB1aS5kZW5zaXR5QWN0aW9uKHRoaXMucGx1Z2luLmRhdGEuZGVuc2l0eSwgKGRlbnNpdHkpID0+IHtcbiAgICAgICAgdGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5ID0gZGVuc2l0eTtcbiAgICAgICAgdm9pZCB0aGlzLnBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICB0aGlzLmxlYXZlUGFnZSgpO1xuICAgIHRoaXMubGVhdmVQYWdlID0gKCkgPT4ge307XG4gICAgd2hpbGUgKHRoaXMudGFicz8uZWwubmV4dFNpYmxpbmcpIHRoaXMudGFicy5lbC5uZXh0U2libGluZy5yZW1vdmUoKTtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHVpLnBhbmVDb250ZXh0KGVsKS5jb21wYWN0O1xuICAgIC8vIEEgYm9hcmQgZmlsbHMgaXRzIHBhbmU6IHRoZSBjbGFzcyBnb2VzIG9uIHRoZSBib2FyZCdzIGNvbnRhaW5lciwgYW5kIHRoZSBib2FyZCBpcyBkcmF3biBzdHJhaWdodCBpbnRvIGl0LlxuICAgIGVsLnRvZ2dsZUNsYXNzKCdoZWwtYm9hcmQtcGFnZScsIHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCk7XG4gICAgaWYgKHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCkgcmV0dXJuIGRyYXdCb2FyZChlbCwgdGhpcy5wbHVnaW4sIChkcmFnZ2luZykgPT4gdGhpcy5ob2xkKGRyYWdnaW5nKSk7XG4gICAgY29uc3QgcGFnZSA9IGVsLmNyZWF0ZURpdigpO1xuICAgIC8vIFRoZSBwYWdlJ3MgcGFkZGluZyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gaXRzIGNhcmRzIGFuZCBzdGF0ZXMuXG4gICAgcGFnZS5hZGRDbGFzcygnaGVsLXBhZ2UnKTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSBkcmF3Qm9hcmRMaXN0KHBhZ2UsIHRoaXMucGx1Z2luKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpdGVtcycpIGRyYXdJdGVtcyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5maWx0ZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2lucHV0cycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0lucHV0cyhwYWdlLCB0aGlzLmFwcCk7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc3RhdHVzJykgZHJhd1N0YXR1cyhwYWdlKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdjYXJkcycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0NhcmRzKHBhZ2UpO1xuICAgIGVsc2UgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3RGlhbG9ncyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5jb250YWluZXJFbCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbXMgYXMgYSBib2FyZDogZHJhZyBhIGNhcmQgYmV0d2VlbiBsYW5lcywgb3IgdXNlIGl0cyBtZW51IChkcmFnZ2luZyBoYXMgbm8ga2V5Ym9hcmQgZXF1aXZhbGVudCkuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFRoZSBib2FyZCB3aGVyZSBpdCBkb2VzIG5vdCBmaXQgKGEgc2lkZSBwYW5lbCwgYSBuYXJyb3cgcGFuZSk6IG9uZSBsaW5lIHBlciBpdGVtLCBncm91cGVkIGJ5IGxhbmUuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkTGlzdChlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKTogdm9pZCB7XG4gIHVpLmJ1dHRvbih1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnQm9hcmQnIH0pLCB7IHRleHQ6ICdBZGQgaXRlbScsIGljb246ICdwbHVzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogaXRlbS5uYW1lLCBtZXRhOiBpdGVtLmtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSwgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSB9KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIGBob2xkYCBzdG9wcyByZWRyYXdzIHdoaWxlIGEgY2FyZCBpcyBkcmFnZ2VkOiBhIHJlZHJhdyB3b3VsZCB0YWtlIHRoZSBjYXJkIGF3YXkuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvbGQ6IChkcmFnZ2luZzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBib2FyZCA9IHVpLmJvYXJkKGVsLCB7XG4gICAgbGFiZWw6ICdJdGVtcycsXG4gICAgb25EcmFnU3RhcnQ6ICgpID0+IGhvbGQodHJ1ZSksXG4gICAgb25EcmFnRW5kOiAoKSA9PiBob2xkKGZhbHNlKSxcbiAgICBvbkRyb3A6IChpZCwgbGFuZSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IHN0YXR1cyA9IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGxhbmUpO1xuICAgICAgaWYgKHN0YXR1cykgdm9pZCBwbHVnaW4ubW92ZShpZCwgc3RhdHVzLmlkLCBpbmRleCk7XG4gICAgfSxcbiAgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGxhbmUgPSBib2FyZC5sYW5lKHsgaWQ6IHN0YXR1cy5pZCwgbGFiZWw6IHN0YXR1cy50ZXh0LCB0aXRsZTogc3RhdHVzLnRleHQsIG9uVGl0bGVDbGljazogKCkgPT4gdWkubm90aWNlKGAke2l0ZW1zLmxlbmd0aH0gaW4gJHtzdGF0dXMudGV4dH1gKSB9KTtcbiAgICB1aS5iYWRnZShsYW5lLmhlYWQsIFN0cmluZyhpdGVtcy5sZW5ndGgpLCBzdGF0dXMudG9uZSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUobGFuZS5saXN0LCAnTm8gaXRlbXMnLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgY2FyZCA9IGxhbmUuY2FyZCh7XG4gICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICBsYWJlbDogaXRlbS5uYW1lLFxuICAgICAgICBvbk9wZW46ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgY2hlY2s6IHsgY2hlY2tlZDogc3RhdHVzLmlkID09PSAnZG9uZScsIGxhYmVsOiBgRG9uZTogJHtpdGVtLm5hbWV9YCwgb25Ub2dnbGU6IChkb25lKSA9PiB2b2lkIHBsdWdpbi5tb3ZlKGl0ZW0uaWQsIGRvbmUgPyAnZG9uZScgOiAndG9kbycsIDApIH0sXG4gICAgICB9KTtcbiAgICAgIGNhcmQuY29udGVudC5zZXRUZXh0KGl0ZW0ubmFtZSk7XG4gICAgICB1aS5tb3JlQnV0dG9uKGNhcmQuYWN0aW9ucywgKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSk7XG4gICAgICB1aS5iYWRnZShjYXJkLm1ldGEsIGl0ZW0ua2luZCk7XG4gICAgICBpZiAoaXRlbS5waW5uZWQpIHVpLmNoaXAoY2FyZC5tZXRhLCAnUGlubmVkJywgeyB0b25lOiAnYWNjZW50JyB9KTtcbiAgICB9XG4gICAgaWYgKHN0YXR1cy5pZCA9PT0gJ3RvZG8nKSB1aS5idXR0b24obGFuZS5mb290ZXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAnbGluaycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgZ3JvdXAgY29udGVudDogY2FyZHMsIGRpc2Nsb3N1cmUgY2FyZHMsIGtleS12YWx1ZSBsaXN0cywgY29kZSBibG9ja3MsIGNoYW5nZWQgbGluZXMsIGNvbW1lbnQgdGhyZWFkcywgYW5kIHRoZSBwYXJ0cyBmb3Jcbi8vIGNvbGxlY3Rpb25zIHdpdGggYXJ0d29yayBhbmQgZmlndXJlcyAobWVkaWEgY2FyZHMsIHJhdGluZ3MsIHN0YXQgdGlsZXMsIGhlYWRpbmdzLCBhIG1vbnRoIGdyaWQpLCBhbmQgdGhlIHBhcnRzIHRoYXRcbi8vIGNoYW5nZSB0aGUgbGF5b3V0IGFzIHRoZSBwYW5lbCBpcyByZXNpemVkLlxuaW1wb3J0IHsgdWksIHR5cGUgRHJhd2VySGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlOiB0aGUgbGF5b3V0cyB3YXRjaGluZyBpdHMgd2lkdGguICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NhcmRzKGVsOiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBjYXJkID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCcpLCB7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gIHVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XG4gIHVpLmJ1dHRvbihjYXJkLmZvb3RlciwgeyB0ZXh0OiAnT3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdPcGVuZWQgUmVhZGluZyBsaXN0JykgfSk7XG5cbiAgY29uc3Qgd2FybmluZyA9IHVpLmNhcmQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBuZWVkcyBhdHRlbnRpb24nKSwgeyB0aXRsZTogJ1doaWNoIGZvbGRlcj8nLCBpY29uOiAnY2lyY2xlLWhlbHAnLCB0b25lOiAnd2FybmluZycsIGF0dGVudGlvbjogdHJ1ZSB9KTtcbiAgdWkuY2hvaWNlTGlzdCh3YXJuaW5nLmJvZHksIHtcbiAgICBsYWJlbDogJ0ZvbGRlcicsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlcycsIHRleHQ6ICdOb3RlcycsIGtleTogJzEnIH0sIHsgdmFsdWU6ICdhcmNoaXZlJywgdGV4dDogJ0FyY2hpdmUnLCBrZXk6ICcyJyB9XSxcbiAgICBvbkNoYW5nZTogKHYpID0+IHZvaWQgdWkubm90aWNlKGBQaWNrZWQgJHt2fWApLFxuICB9KTtcblxuICAvLyBXaXRob3V0IGBvblRvZ2dsZWAgYSBkaXNjbG9zdXJlIGNhcmQgb3BlbnMgYW5kIGNsb3NlcyBpdHNlbGYuXG4gIGNvbnN0IG1vcmUgPSB1aS5kaXNjbG9zdXJlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEaXNjbG9zdXJlJyksIHsgdGl0bGU6ICdBYm91dCB0aGlzIGxpc3QnLCBzdW1tYXJ5OiAnTm90ZXMgYW5kIGxpbmtzJywgb3BlbjogdHJ1ZSB9KTtcbiAgdWkuYmFkZ2UobW9yZS5sZWFkLCAnMScsICdhY2NlbnQnKTtcbiAgdWkua2V5VmFsdWUobW9yZS5ib2R5LCBbXG4gICAgeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9LFxuICAgIHsga2V5OiAnS2luZHMnLCB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSwgaXNOZXc6IChrKSA9PiBrID09PSAnbGluaycgfSxcbiAgICB7IGtleTogJ1NlY3JldHMnLCB2YWx1ZTogW10sIGVtcHR5OiAnTm9uZScgfSxcbiAgXSk7XG5cbiAgLy8gT25seSBzaG93biBoZXJlOiBhIHBhZ2Ugb2YgeW91ciBvd24gb3BlbnMgdGhlIHN0ZXAsIGFuZCByZXBvcnRzIGl0IHRvIHRoZSB0YWIncyBoaXN0b3J5LlxuICB1aS5icmVhZGNydW1icyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQnJlYWRjcnVtYnMnKSwge1xuICAgIGl0ZW1zOiBbeyBpZDogJ2dhcmRlbicsIHRleHQ6ICdHYXJkZW4nIH0sIHsgaWQ6ICdiZWRzJywgdGV4dDogJ0JlZHMnIH0sIHsgaWQ6ICdyb3NlcycsIHRleHQ6ICdSb3NlcycgfV0sXG4gICAgb25TZWxlY3Q6IChpZCkgPT4gdWkubm90aWNlKGBPcGVuICR7aWR9YCksXG4gIH0pO1xuXG4gIC8vIEEgdGFibGUgb2YgY29udGVudHM6IGEgcGFuZWwgdGhhdCBmb2xkcyBmcm9tIGl0cyBoZWFkIGJlc2lkZSBhIHdpZGUgcGFnZSwgdGlja3MgYmVzaWRlIGEgbmFycm93IG9uZS5cbiAgY29uc3QgY29udGVudHMgPSB1aS50b2ModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RhYmxlIG9mIGNvbnRlbnRzJyksIHtcbiAgICBpdGVtczogW3sgaWQ6ICdjYXJkJywgdGV4dDogJ0NhcmQnIH0sIHsgaWQ6ICdkaXNjbG9zdXJlJywgdGV4dDogJ0Rpc2Nsb3N1cmUnLCBsZXZlbDogMiB9LCB7IGlkOiAnY29kZScsIHRleHQ6ICdDb2RlIGJsb2NrJyB9XSxcbiAgICBhY3RpdmU6ICdjYXJkJyxcbiAgICBvblNlbGVjdDogKGlkKSA9PiBjb250ZW50cy5zZXRBY3RpdmUoaWQpLFxuICB9KTtcblxuICBkcmF3UGVlayhlbCk7XG5cbiAgdWkuY29kZUJsb2NrKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2RlIGJsb2NrJyksIFwiY29uc3QgY2FyZCA9IHVpLmNhcmQoZWwsIHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcXG51aS5zdGF0dXNUZXh0KGNhcmQuYm9keSwgJ1N5bmNlZCBhIG1pbnV0ZSBhZ28nLCAnc3VjY2VzcycpO1wiLCB7IGxhYmVsOiAnQ2FyZCBjb2RlJyB9KTtcblxuICB1aS5kaWZmKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGFuZ2VkIGxpbmVzJyksIFtcbiAgICB7IGtpbmQ6ICdnYXAnLCBjb3VudDogNCB9LFxuICAgIHsga2luZDogJ3NhbWUnLCB0ZXh0OiAnIyMgUmVhZGluZyBsaXN0JyB9LFxuICAgIHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0OiAnVHdvIG5vdGVzIHRvIHJlYWQuJyB9LFxuICAgIHsga2luZDogJ2FkZGVkJywgdGV4dDogJ1RocmVlIG5vdGVzIHRvIHJlYWQuJyB9LFxuICBdLCB7XG4gICAgbGFiZWw6ICdDaGFuZ2VzIHRvIHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIGxpbmVBY3Rpb246IHsgaWNvbjogJ2NvcHknLCBsYWJlbDogJ0NvcHkgdGhpcyBsaW5lJywgb25DbGljazogKGF0KSA9PiB2b2lkIG5hdmlnYXRvci5jbGlwYm9hcmQud3JpdGVUZXh0KGF0LmxpbmUudGV4dCkgfSxcbiAgICBvbkxpbmU6IChhdCkgPT4geyBpZiAoYXQubGluZS5raW5kID09PSAnYWRkZWQnKSB1aS50aHJlYWRUZXh0KGF0LnVuZGVyKCksICdBIHBsYWNlIHVuZGVyIGEgbGluZSwgZm9yIGEgcmVtYXJrLicpOyB9LFxuICB9KTtcblxuICBjb25zdCBoZWFkaW5nID0gdWkuc2VjdGlvbkhlYWRpbmcoZWwsIHsgdGl0bGU6ICdDb2xsZWN0aW9uJywgZXh0cmE6ICczIGl0ZW1zJywgbGV2ZWw6IDMgfSk7XG4gIHVpLmJ1dHRvbihoZWFkaW5nLmFjdGlvbnMsIHsgdGV4dDogJ1JlZnJlc2gnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVXAgdG8gZGF0ZScpIH0pO1xuICB1aS5zdGF0VGlsZXMoZWwsIFt7IHZhbHVlOiAnMycsIGxhYmVsOiAnSXRlbXMnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMyBpdGVtcycpIH0sIHsgdmFsdWU6ICcxJywgbGFiZWw6ICdVbnJlYWQnIH1dKTtcbiAgY29uc3QgZ3JpZCA9IHVpLm1lZGlhR3JpZChlbCwgeyBtaW5XaWR0aDogMTIwIH0pO1xuICBmb3IgKGNvbnN0IHRpdGxlIG9mIFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJ10pIHtcbiAgICBjb25zdCBpdGVtID0gdWkubWVkaWFDYXJkKGdyaWQsIHsgYXJ0OiB7IHRpdGxlIH0sIHRpdGxlIH0pO1xuICAgIHVpLnJhdGluZyhpdGVtLmJvZHksIHsgdmFsdWU6IDQgfSk7XG4gICAgdWkuZmlndXJlcyhpdGVtLmJvZHksIFt7IHRleHQ6ICcxMicsIGxhYmVsOiAnTm90ZXMnLCBpY29uOiAnZmlsZS10ZXh0JyB9XSk7XG4gICAgdWkuYnV0dG9uKGl0ZW0uZm9vdGVyLCB7IHRleHQ6ICdPcGVuJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoYE9wZW5lZCAke3RpdGxlfWApIH0pO1xuICB9XG4gIHVpLmFydHdvcmsodWkubWVkaWFHcmlkKGVsLCB7IGxheW91dDogJ3N0cmlwJywgbWluV2lkdGg6IDgwIH0pLCB7IHRpdGxlOiAnTm8gY292ZXInLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnTm8gY292ZXIgeWV0JykgfSk7XG4gIHVpLm1vbnRoR3JpZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9udGgnKSwgeyBtb250aDogbmV3IERhdGUoKSwgZXZlbnRzOiAoZGF5KSA9PiAoZGF5LmVuZHNXaXRoKCctMTUnKSA/IFt7IHRpdGxlOiAnUmV2aWV3JywgbGVhZDogJzk6MDAnIH1dIDogW10pIH0pO1xuICAvLyBPbmUgbnVtYmVyIGEgZGF5LCB3aXRoIGEgZGF5IHBpY2tlZDogYSBjb3VudCB0byBjbGljayB0aHJvdWdoIHRvIGEgbGlzdC5cbiAgY29uc3QgY291bnRlZCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb250aCBvZiBjb3VudHMnKTtcbiAgdWkubW9udGhHcmlkKGNvdW50ZWQsIHsgbW9udGg6IG5ldyBEYXRlKCksIG9uZUxpbmU6IHRydWUsIG1heDogMSwgcGlja2VkOiBgJHtuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgNyl9LTE2YCwgZXZlbnRzOiAoZGF5KSA9PiAoLy0oMDJ8MDl8MTYpJC8udGVzdChkYXkpID8gW3sgdGl0bGU6ICc0JywgdG9vbHRpcDogJzQgZmluaXNoZWQnIH1dIDogW10pIH0pO1xuXG4gIGNvbnN0IHRhbGsgPSB1aS50aHJlYWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RocmVhZCcpKTtcbiAgdGFsay5ldmVudCgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IGFza2VkID0gdGFsay5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYXNrZWQuZWwsIHsgY29tcGFjdDogdHJ1ZSwgdGl0bGU6ICdBZGEnLCBpY29uOiAndXNlcicgfSkuYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICBjb25zdCBhbnN3ZXIgPSBhc2tlZC5yZXBsaWVzKCkuZW50cnkoKTtcbiAgdWkudGhyZWFkVGV4dCh1aS5jYXJkKGFuc3dlci5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ1lvdScsIGljb246ICd1c2VyJywgdG9uZTogJ2FjY2VudCcgfSkuYm9keSwgJ05vdCB5ZXQuXFxuQWZ0ZXIgdGhlIHJldmlldy4nKTtcblxuICBjb25zdCBjaGF0ID0gdWkuY2hhdCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2hhdCcpKTtcbiAgY2hhdC5zeXN0ZW0oJ05vdiAyNiwgOTowMCBBTSBcdTAwQjcgSXRlbSBhZGRlZCcpO1xuICBjb25zdCBxdWVzdGlvbiA9IGNoYXQubWVzc2FnZSh7IGF1dGhvcjogJ0FkYScsIGljb246ICd1c2VyJywgbWV0YTogJzk6MDIgQU0nIH0pO1xuICB1aS50aHJlYWRUZXh0KHF1ZXN0aW9uLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkudGhyZWFkVGV4dChjaGF0Lm1lc3NhZ2UoeyBzaWRlOiAnZW5kJywgbWV0YTogJzk6MDUgQU0nIH0pLmJvZHksICdOb3QgeWV0LicpO1xuXG4gIGNvbnN0IHJvb20gPSB1aS5jaGF0KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGF0LCBmbGF0JyksIHsgbG9vazogJ2ZsYXQnIH0pO1xuICBjb25zdCBidWlsdCA9IHJvb20ubWVzc2FnZSh7IGF1dGhvcjogJ01hcmN1cycsIHJvbGU6ICdFbmdpbmVlcicsIGZhY2U6IHsgdGV4dDogJ01hcmN1cycsIGNvbG9yOiAnYmx1ZScgfSwgbWV0YTogJzk6MzEgQU0nIH0pO1xuICB1aS50aHJlYWRUZXh0KGJ1aWx0LmJvZHksICdUaGUgbWFwIHdvcmtzLCB0aGUgbGlzdCBpcyBuZXh0LicpO1xuICBidWlsdC5mb2xkKHsgc3VtbWFyeTogJ0VkaXRlZCAzIGZpbGVzLCByYW4gMiBjb21tYW5kcycgfSkuYm9keS5zeXN0ZW0oJ0VkaXRlZCBtYXAudHMnKTtcbiAgdWkudGhyZWFkVGV4dChyb29tLm1lc3NhZ2UoeyBzaWRlOiAnZW5kJywgYXV0aG9yOiAnWW91JywgZmFjZTogeyB0ZXh0OiAnWW91JyB9LCBtZXRhOiAnOTo0MCBBTScgfSkuYm9keSwgJ0tlZXAgdGhlIG9sZCBwYWdlIHVudGlsIHRoaXMgaXMgZG9uZS4nKTtcblxuICAvLyBBbiBhZGRyZXNzIGJhcjogYSBsb2NhdGlvbiBhdCByZXN0LCBhIGJveCB3aXRoIGdyb3VwZWQgcmVzdWx0cyBvbmNlIGNsaWNrZWQuXG4gIGNvbnN0IHNoZWxmTmFtZXMgPSBbJ1JlYWRpbmcgbGlzdCcsICdJZGVhcyddO1xuICBjb25zdCBiYXIgPSB1aS5vbW5pYm94KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBZGRyZXNzIGJhcicpLCB7XG4gICAgaWNvbjogJ2ZpbGUtdGV4dCcsXG4gICAgb25RdWVyeTogKHEpID0+IGJhci5zZXRSZXN1bHRzKFt7IHRpdGxlOiAnU2hlbHZlcycsIHJvd3M6IHNoZWxmTmFtZXMuZmlsdGVyKChuKSA9PiBuLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocS50b0xvd2VyQ2FzZSgpKSkubWFwKCh0aXRsZSkgPT4gKHsgdGl0bGUsIGljb246ICdmaWxlLXRleHQnIH0pKSB9XSksXG4gICAgb25DaG9vc2U6IChyb3cpID0+IHZvaWQgdWkubm90aWNlKGBPcGVuZWQgJHtyb3cudGl0bGV9YCksXG4gIH0pO1xuICBiYXIubG9jYXRpb25FbC5zZXRUZXh0KCdSZWFkaW5nIGxpc3QnKTtcblxuICAvLyBSb3dzIGluIGEgbmFycm93IHBhbmUsIGEgdGFibGUgd2hlcmUgdGhlcmUgaXMgcm9vbTogZHJhd24gYWdhaW4gYXMgdGhlIHBhbmVsIGlzIHJlc2l6ZWQgYWNyb3NzIGEgd2lkdGguXG4gIGNvbnN0IHNoZWx2ZXMgPSBbeyBuYW1lOiAnUmVhZGluZyBsaXN0Jywgbm90ZXM6ICcxMicgfSwgeyBuYW1lOiAnSWRlYXMnLCBub3RlczogJzQnIH1dO1xuICBjb25zdCBsYXlvdXQgPSB1aS5yZXNwb25zaXZlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdSZXNwb25zaXZlIGxheW91dCcpLCB7XG4gICAgcmVuZGVyOiAoYXJlYSwgZm9ybWF0KSA9PiB7XG4gICAgICBpZiAoZm9ybWF0ID09PSAnbmFycm93JykgZm9yIChjb25zdCBzIG9mIHNoZWx2ZXMpIHVpLmxpc3RSb3coYXJlYSwgeyB0aXRsZTogcy5uYW1lLCBtZXRhOiBzLm5vdGVzIH0pO1xuICAgICAgZWxzZSB1aS50YWJsZShhcmVhLCB7IGNvbHVtbnM6IFt7IGtleTogJ25hbWUnLCB0aXRsZTogJ1NoZWxmJywgY2VsbDogKHMpID0+IHMubmFtZSB9LCB7IGtleTogJ25vdGVzJywgdGl0bGU6ICdOb3RlcycsIGNlbGw6IChzKSA9PiBzLm5vdGVzIH1dLCByb3dzOiBzaGVsdmVzIH0pO1xuICAgIH0sXG4gIH0pO1xuICAvLyBDYXJkcyBzaWRlIGJ5IHNpZGUgdGhhdCByZS13cmFwIGJ5IHRoZW1zZWx2ZXMuXG4gIGNvbnN0IHdyYXBwaW5nID0gdWkuY29sdW1uR3JpZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ29sdW1uIGdyaWQnKSwgeyBtaW46IDIwMCB9KTtcbiAgZm9yIChjb25zdCBzIG9mIHNoZWx2ZXMpIHVpLmNhcmQod3JhcHBpbmcsIHsgdGl0bGU6IHMubmFtZSwgY29tcGFjdDogdHJ1ZSB9KTtcbiAgLy8gQSBsaXN0IGFuZCB0aGUgc2hlbGYgaXQgb3BlbnM6IHNpZGUgYnkgc2lkZSwgb3Igb25lIGF0IGEgdGltZSB3aXRoIEJhY2sgd2hlbiB0aGUgcGFuZSBpcyBuYXJyb3cuXG4gIGNvbnN0IG1kID0gdWkubWFzdGVyRGV0YWlsKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdMaXN0IGFuZCBpdGVtJyksIHsgb25CYWNrOiAoKSA9PiBtZC5zZXRPcGVuKGZhbHNlKSB9KTtcbiAgZm9yIChjb25zdCBzIG9mIHNoZWx2ZXMpIHVpLmxpc3RSb3cobWQubWFzdGVyLCB7IHRpdGxlOiBzLm5hbWUsIG9uQ2xpY2s6ICgpID0+IHsgbWQuZGV0YWlsLnNldFRleHQocy5uYW1lKTsgbWQuc2V0T3Blbih0cnVlKTsgfSB9KTtcbiAgLy8gT25lIHRoaW5nIGZyb20gdGhlIHBhZ2UsIGF0IGl0cyByaWdodCBlZGdlLiBBIHBsdWdpbiBwYXNzZXMgaXRzIHZpZXcgYXMgYHBhZ2VgLCBhbmQgY2xvc2VzIGl0IHdoZW4gdGhlIHBhZ2UgZ29lcy5cbiAgbGV0IGRyYXdlcjogRHJhd2VySGFuZGxlIHwgbnVsbCA9IG51bGw7XG4gIGNvbnN0IGNsb3NlRHJhd2VyID0gKCkgPT4ge1xuICAgIGRyYXdlcj8uZGVzdHJveSgpO1xuICAgIGRyYXdlciA9IG51bGw7XG4gIH07XG4gIGNvbnN0IG9wZW5lciA9IHVpLmJ1dHRvbih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRHJhd2VyJyksIHtcbiAgICB0ZXh0OiAnQWJvdXQgdGhlIHJlYWRpbmcgbGlzdCcsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgY2xvc2UgPSAoKSA9PiB7XG4gICAgICAgIGNsb3NlRHJhd2VyKCk7XG4gICAgICAgIG9wZW5lci5lbC5mb2N1cygpO1xuICAgICAgfTtcbiAgICAgIGRyYXdlciA9IHVpLmRyYXdlcih7IGxhYmVsOiAnUmVhZGluZyBsaXN0JywgcGFnZTogZWwucGFyZW50RWxlbWVudCEsIG9uQ2xvc2U6IGNsb3NlIH0pO1xuICAgICAgZHJhd2VyLmhlYWQuY3JlYXRlRGl2KHsgdGV4dDogJ1JlYWRpbmcgbGlzdCcgfSk7XG4gICAgICB1aS5idXR0b24oZHJhd2VyLmhlYWQsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAneCcsIGxhYmVsOiAnQ2xvc2UnLCBvbkNsaWNrOiBjbG9zZSB9KTtcbiAgICAgIHVpLmtleVZhbHVlKGRyYXdlci5ib2R5LCBbeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9XSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIFRoZSBzYW1lIHdhdGNoIG9uIGFuIGVsZW1lbnQgb2YgeW91ciBvd24sIHRvIGNoYW5nZSBzb21ldGhpbmcgd2l0aG91dCByZWRyYXdpbmcgaXQuXG4gIGNvbnN0IHN0YXR1cyA9IHVpLnN0YXR1c1RleHQoZWwsIGBGb3JtYXQ6ICR7bGF5b3V0LmZvcm1hdH1gKTtcbiAgY29uc3Qgd2F0Y2ggPSB1aS53YXRjaEZvcm1hdChsYXlvdXQuZWwsIChmb3JtYXQpID0+IHN0YXR1cy5zZXRUZXh0KGBGb3JtYXQ6ICR7Zm9ybWF0fWApKTtcbiAgcmV0dXJuICgpID0+IHtcbiAgICBsYXlvdXQuc3RvcCgpO1xuICAgIG1kLnN0b3AoKTtcbiAgICBjbG9zZURyYXdlcigpO1xuICAgIHdhdGNoLnN0b3AoKTtcbiAgfTtcbn1cblxuLyoqIEEgY2FyZCB0aGF0IGxpc3RzIHR3byBvZiBpdHMgZml2ZSBub3RlczogYSByZXN0IG9mIHRoZSBwb2ludGVyLCBvciBpdHMgbGFzdCBsaW5lLCBncm93cyBpdCB0byBhbGwgb2YgdGhlbS4gKi9cbmZ1bmN0aW9uIGRyYXdQZWVrKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAvLyBBIHBhcnQgbmV3ZXIgdGhhbiB0aGUgYXBwIGl0IHJ1bnMgaW4gaXMgbm90IHRoZXJlOiBsZWF2ZSBpdHMgc2VjdGlvbiBvdXQgcmF0aGVyIHRoYW4gYnJlYWsgdGhlIHBhZ2UuXG4gIGlmICghdWkucGVlaykgcmV0dXJuO1xuICBjb25zdCBub3RlcyA9IFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJywgJ1BhY2tpbmcgZm9yIHRoZSB0cmlwJywgJ1F1ZXN0aW9ucyBmb3IgQWRhJywgJ1JlY2lwZXMgdG8gdHJ5J107XG4gIGNvbnN0IGRyYXcgPSAocGFyZW50OiBIVE1MRWxlbWVudCwgY291bnQ6IG51bWJlcikgPT4ge1xuICAgIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHBhcmVudCwgeyB0aXRsZTogJ1Bpbm5lZCBub3RlcycsIGNvbXBhY3Q6IHRydWUgfSk7XG4gICAgZm9yIChjb25zdCB0aXRsZSBvZiBub3Rlcy5zbGljZSgwLCBjb3VudCkpIHVpLmxpc3RSb3coY2FyZC5ib2R5LCB7IHRpdGxlLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcbiAgICByZXR1cm4gY2FyZDtcbiAgfTtcbiAgY29uc3QgY2FyZCA9IGRyYXcodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBncm93cycpLCAyKTtcbiAgY29uc3QgbW9yZSA9IHVpLmJ1dHRvbihjYXJkLmJvZHksIHsgdGV4dDogYCske25vdGVzLmxlbmd0aCAtIDJ9IG1vcmVgLCB2YXJpYW50OiAnbGluaycgfSk7XG4gIHVpLnBlZWsoY2FyZC5lbCwgeyBsYWJlbDogJ0FsbCBwaW5uZWQgbm90ZXMnLCBkcmF3OiAocGFyZW50KSA9PiB2b2lkIGRyYXcocGFyZW50LCBub3Rlcy5sZW5ndGgpLCB0cmlnZ2VyczogW21vcmUuZWxdIH0pO1xufVxuIiwgIi8vIEV2ZXJ5dGhpbmcgdGhhdCBvcGVucyBvdmVyIHRoZSBwYWdlOiBtb2RhbHMsIHBvcG92ZXJzLCBtZW51cyBhbmQgbm90aWNlcywgYW5kIHRoZSBzdGFuZGFyZCBhY3Rpb25zLlxuaW1wb3J0IHsgdWksIHR5cGUgQWN0aW9uSWQsIHR5cGUgTWVudUl0ZW1TcGVjIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgZHJhd0Zsb2F0aW5nIH0gZnJvbSAnLi9mbG9hdGluZyc7XG5cbi8qKiBgaG9zdGAgaXMgd2hhdCB0aGUgZmxvYXRpbmcgYnV0dG9uIHNpdHMgb3Zlci4gUmV0dXJucyB3aGF0IHJlbW92ZXMgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0RpYWxvZ3MoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaG9zdDogSFRNTEVsZW1lbnQpOiAoKSA9PiB2b2lkIHtcbiAgY29uc3QgeyBhcHAgfSA9IHBsdWdpbjtcblxuICBjb25zdCBtb2RhbHMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb2RhbHMnKSwgeyBsYWJlbDogJ01vZGFscycgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnQ29uZmlybScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5jb25maXJtKGFwcCwgeyB0aXRsZTogJ0Rpc2NhcmQgY2hhbmdlcycsIG1lc3NhZ2U6ICdEaXNjYXJkIHRoZSBjaGFuZ2VzIHRvIHRoaXMgaXRlbT8nLCBhY3Rpb246ICdEaXNjYXJkJywgZGFuZ2VyOiB0cnVlIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywgeyB0ZXh0OiAnUHJvbXB0Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5wcm9tcHQoYXBwLCB7IHRpdGxlOiAnUmVuYW1lIGl0ZW0nLCBsYWJlbDogJ05hbWUnLCB2YWx1ZTogJ1JlYWRpbmcgbGlzdCcsIGFjdGlvbjogJ1JlbmFtZScgfSkgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnQ2hvb3NlJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNob29zZShhcHAsIHtcbiAgICAgIHRpdGxlOiAnUGljayBhIHRlbXBsYXRlJyxcbiAgICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnYmxhbmsnLCB0ZXh0OiAnQmxhbmsnLCBkZXRhaWw6ICdBbiBlbXB0eSBub3RlJywgaWNvbjogJ2ZpbGUnIH0sIHsgdmFsdWU6ICdkYWlseScsIHRleHQ6ICdEYWlseSBub3RlJywgZGV0YWlsOiAnSGVhZGluZ3MgZm9yIHRoZSBkYXknLCBpY29uOiAnY2FsZW5kYXInIH1dLFxuICAgIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdGb3JtJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmZvcm0oYXBwLCB7XG4gICAgICB0aXRsZTogJ0ltcG9ydCBpdGVtcycsIGFjdGlvbjogJ0ltcG9ydCcsIG1lc3NhZ2U6ICdDb3BpZXMgdGhlIGl0ZW1zIGZyb20gYSBmb2xkZXIgaW50byB0aGlzIGxpc3QuJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAncGF0aCcsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdGb2xkZXInLCBwbGFjZWhvbGRlcjogJ05vdGVzL0xpc3RzJyB9LFxuICAgICAgICB7IGlkOiAna2luZCcsIGtpbmQ6ICdzZWxlY3QnLCBsYWJlbDogJ0tpbmQnLCBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdGUnLCBsYWJlbDogJ05vdGUnIH0sIHsgdmFsdWU6ICdsaW5rJywgbGFiZWw6ICdMaW5rJyB9XSB9LFxuICAgICAgICB7IGlkOiAnd2hlbicsIGtpbmQ6ICdjaG9pY2UnLCBsYWJlbDogJ1doZW4nLCB2YWx1ZTogJ25vdycsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm93JywgbGFiZWw6ICdOb3cnIH0sIHsgdmFsdWU6ICdsYXRlcicsIGxhYmVsOiAnVG9uaWdodCcgfV0gfSxcbiAgICAgICAgeyBpZDogJ3BhcnRzJywga2luZDogJ211bHRpJywgbGFiZWw6ICdJbmNsdWRlJywgdmFsdWU6IFsndGFncyddLCBvcHRpb25zOiBbeyB2YWx1ZTogJ3RhZ3MnLCBsYWJlbDogJ1RhZ3MnIH0sIHsgdmFsdWU6ICdsaW5rcycsIGxhYmVsOiAnTGlua3MnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdvcGVuJywga2luZDogJ2NoZWNrYm94JywgbGFiZWw6ICdPcGVuIHdoZW4gZG9uZScsIHZhbHVlOiB0cnVlIH0sXG4gICAgICBdLFxuICAgIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdEaWFsb2cnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuZGlhbG9nKGFwcCwge1xuICAgICAgdGl0bGU6ICdFeHBvcnQgaXRlbXMnLCBpY29uOiAnZG93bmxvYWQnLFxuICAgICAgcmVuZGVyOiAoYm9keSkgPT4gdm9pZCB1aS5rZXlWYWx1ZShib2R5LCBbeyBrZXk6ICdJdGVtcycsIHZhbHVlOiBTdHJpbmcocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKSB9LCB7IGtleTogJ0Zvcm1hdCcsIHZhbHVlOiAnTWFya2Rvd24nIH1dKSxcbiAgICAgIGFjdGlvbnM6IFt7IHRleHQ6ICdFeHBvcnQnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IChjdHgpID0+IGN0eC5jbG9zZSgnZXhwb3J0ZWQnKSB9XSxcbiAgICB9KSxcbiAgfSk7XG5cbiAgY29uc3QgaXRlbXMgPSAoKTogTWVudUl0ZW1TcGVjW10gPT4gW1xuICAgIHsgdGl0bGU6ICdSZW5hbWUnLCBpY29uOiAncGVuY2lsJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1JlbmFtZScpIH0sXG4gICAgeyB0aXRsZTogJ1Bpbm5lZCcsIGNoZWNrZWQ6IHRydWUsIG9uQ2xpY2s6ICgpID0+IHt9IH0sXG4gICAgJ3NlcGFyYXRvcicsXG4gICAgeyB0aXRsZTogJ0RlbGV0ZScsIGljb246ICd0cmFzaC0yJywgZGFuZ2VyOiB0cnVlLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnRGVsZXRlJykgfSxcbiAgXTtcbiAgY29uc3QgZmxvYXRpbmcgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdQb3BvdmVycyBhbmQgbWVudXMnKSwgeyBsYWJlbDogJ1BvcG92ZXJzIGFuZCBtZW51cycgfSk7XG4gIGNvbnN0IGFuY2hvciA9IHVpLmJ1dHRvbihmbG9hdGluZywge1xuICAgIHRleHQ6ICdQb3BvdmVyJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBjb25zdCBwb3AgPSB1aS5wb3BvdmVyKGFuY2hvci5lbCwgeyB0aXRsZTogJ1F1aWNrIG5vdGUnLCBpY29uOiAnbWVzc2FnZS1jaXJjbGUnLCBxdW90ZTogJ1RoZSB0ZXh0IGl0IGlzIGFib3V0LicgfSk7XG4gICAgICB1aS50ZXh0SW5wdXQocG9wLmJvZHksIHsgcGxhY2Vob2xkZXI6ICdBZGQgYSBub3RlJywgbGFiZWw6ICdOb3RlJyB9KTtcbiAgICAgIHVpLmJ1dHRvbihwb3AuZm9vdGVyLCB7IHRleHQ6ICdTYXZlJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiBwb3AuY2xvc2UoKSB9KTtcbiAgICB9LFxuICB9KTtcbiAgLy8gVW5kZXIgdGhlIGJ1dHRvbiwgbm90IGF0IHRoZSBwb2ludGVyOiBhIGJ1dHRvbiBwcmVzc2VkIGZyb20gdGhlIGtleWJvYXJkIGhhcyBubyBwb2ludGVyIHBvc2l0aW9uLlxuICBjb25zdCBvcGVuZXIgPSB1aS5idXR0b24oZmxvYXRpbmcsIHtcbiAgICB0ZXh0OiAnTWVudScsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgeyBsZWZ0LCBib3R0b20gfSA9IG9wZW5lci5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHVpLm1lbnUoaXRlbXMoKSwgeyB4OiBsZWZ0LCB5OiBib3R0b20gfSwgeyBkb2M6IG9wZW5lci5lbC5vd25lckRvY3VtZW50IH0pO1xuICAgIH0sXG4gIH0pO1xuICB1aS5tZW51QnV0dG9uKGZsb2F0aW5nLCB7IHRleHQ6ICdBZGQgdG9cdTIwMjYnLCBpdGVtcyB9KTtcbiAgdWkubW9yZUJ1dHRvbihmbG9hdGluZywgaXRlbXMpO1xuICB1aS5zcGxpdEJ1dHRvbihmbG9hdGluZywgeyB0ZXh0OiAnU2hhcmUnLCBsYWJlbDogJ01vcmUgd2F5cyB0byBzaGFyZScsIGl0ZW1zOiBpdGVtcygpLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnU2hhcmVkJykgfSk7XG5cbiAgY29uc3Qgbm90aWNlcyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ05vdGljZXMnKSwgeyBsYWJlbDogJ05vdGljZXMnIH0pO1xuICBmb3IgKGNvbnN0IGtpbmQgb2YgWydpbmZvJywgJ3N1Y2Nlc3MnLCAnZXJyb3InXSBhcyBjb25zdCkge1xuICAgIHVpLmJ1dHRvbihub3RpY2VzLCB7IHRleHQ6IGtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKGBUaGlzIGlzIGEgJHtraW5kfSBub3RpY2UuYCwgeyBraW5kIH0pIH0pO1xuICB9XG4gIHVpLmJ1dHRvbihub3RpY2VzLCB7XG4gICAgdGV4dDogJ1dpdGggYW4gYWN0aW9uJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMiBpdGVtcyBuZWVkIHJldmlldy4nLCB7IGFjdGlvbjogeyB0ZXh0OiAnUmV2aWV3Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1Jldmlld2luZy4nKSB9IH0pLFxuICB9KTtcblxuICBjb25zdCBsZWF2ZSA9IGRyYXdGbG9hdGluZyhlbCwgcGx1Z2luLCBob3N0KTtcblxuICAvLyBBIHN0YW5kYXJkIGFjdGlvbiBoYXMgaXRzIGljb24sIGxhYmVsIGFuZCBsb29rIGFscmVhZHkuIGBkZWxldGVgIGFuZCBgcmVtb3ZlYCBhc2sgZmlyc3QuXG4gIGNvbnN0IGFjdGlvbnMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdTdGFuZGFyZCBhY3Rpb25zJyksIHsgbGFiZWw6ICdTdGFuZGFyZCBhY3Rpb25zJyB9KTtcbiAgZm9yIChjb25zdCBpZCBvZiBPYmplY3Qua2V5cyh1aS5TVEFOREFSRF9BQ1RJT05TKSBhcyBBY3Rpb25JZFtdKSB7XG4gICAgdWkuYWN0aW9uKGFjdGlvbnMsIGlkLCB7IGFwcCwgc3ViamVjdDogJ0V4YW1wbGUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSh1aS5TVEFOREFSRF9BQ1RJT05TW2lkXS5sYWJlbCkgfSk7XG4gIH1cbiAgcmV0dXJuIGxlYXZlO1xufVxuIiwgIi8vIHVpLmZsb2F0aW5nQnV0dG9uOiBhIHRhYiBvbiB0aGUgYm90dG9tIGVkZ2Ugb2YgdGhlIHZpZXcsIHdpdGggYSBzbWFsbCBjb252ZXJzYXRpb24gaW4gaXRzIHBhbmVsLiB1aS5mbG9hdGluZ0JveDogYSBub3RlXG4vLyB3cml0dGVuIGJlc2lkZSB0aGUgcGFnZSwgbWluaW1pemVkIHRvIGEgdGFiIG9mIGl0cyBvd24uXG5pbXBvcnQgeyB1aSwgdHlwZSBGbG9hdGluZ0JveEhhbmRsZSwgdHlwZSBGbG9hdGluZ1BlZWsgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5cbi8qKiBQdXRzIHRoZSB0YWIgb3ZlciBgaG9zdGAgYW5kIGl0cyBjb250cm9scyBpbiBgZWxgLiBSZXR1cm5zIHdoYXQgcmVtb3ZlcyBpdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3RmxvYXRpbmcoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaG9zdDogSFRNTEVsZW1lbnQpOiAoKSA9PiB2b2lkIHtcbiAgLy8gQSBwYXJ0IG5ld2VyIHRoYW4gdGhlIGFwcCBpdCBydW5zIGluIGlzIG5vdCB0aGVyZTogbGVhdmUgaXRzIHNlY3Rpb24gb3V0IHJhdGhlciB0aGFuIGJyZWFrIHRoZSBwYWdlLlxuICBpZiAoIXVpLmZsb2F0aW5nQnV0dG9uKSByZXR1cm4gKCkgPT4ge307XG4gIGxldCBwZWVrOiBGbG9hdGluZ1BlZWsgfCBudWxsID0gbnVsbDtcbiAgY29uc3QgY2xvc2VQZWVrID0gKCkgPT4ge1xuICAgIHBlZWs/LmNsb3NlKCk7XG4gICAgcGVlayA9IG51bGw7XG4gIH07XG4gIGNvbnN0IG9yYiA9IHVpLmZsb2F0aW5nQnV0dG9uKGhvc3QsIHtcbiAgICBzdGF0ZTogeyByZXBseTogdHJ1ZSB9LFxuICAgIHNpemU6IHBsdWdpbi5kYXRhLnBhbmVsU2l6ZSxcbiAgICBvblJlc2l6ZTogKHNpemUpID0+IHtcbiAgICAgIHBsdWdpbi5kYXRhLnBhbmVsU2l6ZSA9IHNpemU7XG4gICAgICB2b2lkIHBsdWdpbi5zYXZlKCk7XG4gICAgfSxcbiAgICBhdDogcGx1Z2luLmRhdGEudGFiQXQsXG4gICAgb25Nb3ZlOiAoYXQpID0+IHtcbiAgICAgIHBsdWdpbi5kYXRhLnRhYkF0ID0gYXQ7XG4gICAgICB2b2lkIHBsdWdpbi5zYXZlKCk7XG4gICAgfSxcbiAgICAvLyBPcGVuaW5nIGl0IHJlYWRzIHRoZSByZXBseS5cbiAgICBvblRvZ2dsZTogKG9wZW4pID0+IHtcbiAgICAgIGlmICghb3BlbikgcmV0dXJuO1xuICAgICAgY2xvc2VQZWVrKCk7XG4gICAgICBvcmIuc2V0U3RhdGUoe30pO1xuICAgIH0sXG4gIH0pO1xuICBvcmIucGFuZWwudGl0bGUoeyB0ZXh0OiAnUmVhZGluZyBsaXN0JywgdG9uZTogJ2FjY2VudCcsIHN0YXR1c0xhYmVsOiAnT3BlbicgfSk7XG4gIGNvbnN0IHRhbGsgPSB1aS5jaGF0KG9yYi5wYW5lbC5ib2R5KTtcbiAgY29uc3Qgc2F5ID0gKHRleHQ6IHN0cmluZykgPT4gdWkudGhyZWFkVGV4dCh0YWxrLm1lc3NhZ2UoeyBzaWRlOiAnZW5kJyB9KS5ib2R5LCB0ZXh0KTtcbiAgdWkudGhyZWFkVGV4dCh0YWxrLm1lc3NhZ2UoeyBhdXRob3I6ICdBZGEnLCBpY29uOiAndXNlcicgfSkuYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICB1aS5idXR0b24ob3JiLnBhbmVsLmFjdGlvbnMsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2hlY2snLCBsYWJlbDogJ01hcmsgYXMgZG9uZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdEb25lJykgfSk7XG4gIHVpLmNvbXBvc2VyKG9yYi5wYW5lbC5mb290LCB7IGxheW91dDogJ2NhcmQnLCBzdWJtaXRJY29uOiAnYXJyb3ctdXAnLCBwbGFjZWhvbGRlcjogJ1JlcGx5XHUyMDI2Jywgb25TdWJtaXQ6ICh0ZXh0KSA9PiB2b2lkIHNheSh0ZXh0KSB9KTtcblxuICBjb25zdCBjb250cm9scyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0Zsb2F0aW5nIGJ1dHRvbicpLCB7IGxhYmVsOiAnRmxvYXRpbmcgYnV0dG9uJyB9KTtcbiAgdWkuYnV0dG9uKGNvbnRyb2xzLCB7XG4gICAgdGV4dDogJ1BlZWsnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIG9yYi5zZXRPcGVuKGZhbHNlKTtcbiAgICAgIGNvbnN0IHNob3duID0gb3JiLnBlZWsoeyB0aXRsZTogJ1JlYWRpbmcgbGlzdCcsIHRvbmU6ICdhY2NlbnQnLCBzdGF0dXNMYWJlbDogJ09wZW4nLCB0ZXh0OiAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jywgb25DbGljazogKCkgPT4gb3JiLnNldE9wZW4odHJ1ZSkgfSk7XG4gICAgICBwZWVrID0gc2hvd247XG4gICAgICB1aS5idXR0b24oc2hvd24uaGVhZCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd4JywgbGFiZWw6ICdEaXNtaXNzJywgb25DbGljazogY2xvc2VQZWVrIH0pO1xuICAgICAgdWkuYnV0dG9uKHNob3duLnBpY2tzLCB7XG4gICAgICAgIHRleHQ6ICdOb3QgeWV0JyxcbiAgICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICAgIHNheSgnTm90IHlldC4nKTtcbiAgICAgICAgICBvcmIuc2V0T3Blbih0cnVlKTtcbiAgICAgICAgfSxcbiAgICAgIH0pO1xuICAgIH0sXG4gIH0pO1xuICBsZXQgYm94OiBGbG9hdGluZ0JveEhhbmRsZSB8IG51bGwgPSBudWxsO1xuICBpZiAodWkuZmxvYXRpbmdCb3gpXG4gICAgdWkuYnV0dG9uKGNvbnRyb2xzLCB7XG4gICAgICB0ZXh0OiAnRmxvYXRpbmcgYm94JyxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgLy8gT25lIGF0IGEgdGltZTogdGhlIGJ1dHRvbiBicmluZ3MgYmFjayB0aGUgb25lIHRoYXQgaXMgdGhlcmUuXG4gICAgICAgIGlmIChib3gpIHJldHVybiBib3gucmVzdG9yZSgpO1xuICAgICAgICBib3ggPSB1aS5mbG9hdGluZ0JveChob3N0LCB7IHRpdGxlOiAnTmV3IG5vdGUnLCBpY29uOiAnbm90ZWJvb2stcGVuJywgb25DbG9zZTogKCkgPT4gKGJveCA9IG51bGwpIH0pO1xuICAgICAgICB1aS5jb21wb3Nlcihib3guYm9keSwgeyBsYXlvdXQ6ICdjYXJkJywgc3VibWl0SWNvbjogJ2Fycm93LXVwJywgcGxhY2Vob2xkZXI6ICdXcml0ZSB3aGlsZSB5b3UgbG9vayBhdCB0aGUgcGFnZScsIG9uU3VibWl0OiAoKSA9PiBib3g/LmNsb3NlKCkgfSk7XG4gICAgICAgIGJveC5yZXN0b3JlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGJveD8uY2xvc2UoKTtcbiAgICBvcmIuZGVzdHJveSgpO1xuICB9O1xufVxuIiwgIi8vIEJ1dHRvbnMgYW5kIGZvcm0gY29udHJvbHMuIGB1aS5zZXR0aW5ncy5zZWN0aW9uYCBpcyBhIGhlYWRpbmcgYW5kIGl0cyBjb250YWluZXIsIGluIGEgdmlldyBhcyBpbiBhIHNldHRpbmdzIHRhYi5cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5cbi8qKiBSZXR1cm5zIHdoYXQgZnJlZXMgdGhlIHBhZ2UncyBlZGl0b3IsIGZvciB3aGVuIHRoZSBwYWdlIGlzIGRyYXduIG92ZXIuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0lucHV0cyhlbDogSFRNTEVsZW1lbnQsIGFwcDogQXBwKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IGJ1dHRvbnMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCdXR0b25zJyksIHsgbGFiZWw6ICdCdXR0b24gdmFyaWFudHMnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGVmYXVsdCcgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdQcmltYXJ5JywgdmFyaWFudDogJ3ByaW1hcnknIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGFuZ2VyJywgdmFyaWFudDogJ2RhbmdlcicgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdMaW5rJywgdmFyaWFudDogJ2xpbmsnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdzZXR0aW5ncycsIGxhYmVsOiAnQ29uZmlndXJlJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ1ByZXNzZWQnLCBwcmVzc2VkOiB0cnVlIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGlzYWJsZWQnLCBkaXNhYmxlZDogdHJ1ZSB9KTtcblxuICBjb25zdCBmaWVsZHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRmllbGRzJyk7XG4gIC8vIEEgZmllbGQgbmFtZXMgaXRzIGNvbnRyb2wgYW5kIHNob3dzIGl0cyBoaW50IGFuZCBlcnJvci5cbiAgY29uc3QgbmFtZSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ05hbWUnLCBoaW50OiAnU2hvd24gaW4gdGhlIGxpc3RzLicsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChuYW1lLmNvbnRyb2wsIHsgdmFsdWU6ICdSZWFkaW5nIGxpc3QnLCBvbklucHV0OiAodikgPT4gbmFtZS5zZXRFcnJvcih2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpIH0pO1xuICBjb25zdCBrZXkgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdBUEkga2V5JywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KGtleS5jb250cm9sLCB7IHNlY3JldDogdHJ1ZSwgcGxhY2Vob2xkZXI6ICdQYXN0ZSB0aGUga2V5JyB9KTtcbiAgY29uc3Qgbm90ZSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0Rlc2NyaXB0aW9uJywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KG5vdGUuY29udHJvbCwgeyBtdWx0aWxpbmU6IHRydWUsIHJvd3M6IDMsIHBsYWNlaG9sZGVyOiAnV2hhdCB0aGUgaXRlbSBpcyBmb3InIH0pO1xuICB1aS50ZXh0SW5wdXQodWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnRHVlJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgdHlwZTogJ2RhdGUnLCB2YWx1ZTogJzIwMjYtMDMtMDUnIH0pO1xuICB1aS50ZXh0SW5wdXQodWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnQmlsbGluZyBtb250aCcsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IHR5cGU6ICdtb250aCcsIHZhbHVlOiAnMjAyNi0wMycgfSk7XG4gIGNvbnN0IGludmFsaWQgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdMaW1pdCcsIGlubGluZTogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KGludmFsaWQuY29udHJvbCwgeyB0eXBlOiAnbnVtYmVyJywgdmFsdWU6ICcwJyB9KTtcbiAgaW52YWxpZC5zZXRFcnJvcignRW50ZXIgYSBudW1iZXIgYWJvdmUgMC4nKTtcbiAgY29uc3Qga2luZCA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0tpbmQnLCBpbmxpbmU6IHRydWUgfSk7XG4gIC8vIFBpY2tlZCB3aXRoIENtZCBoZWxkLCBhIGtpbmQgaXMgZm9yIHRoaXMgaXRlbSBvbmx5OiB0aGUgcmluZyBzYXlzIHNvLlxuICBjb25zdCBraW5kcyA9IHVpLmRyb3Bkb3duKGtpbmQuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlJyB9LCB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rJyB9XSwgdmFsdWU6ICdub3RlJywgb25jZTogdHJ1ZSxcbiAgICBvbkNoYW5nZTogKF9raW5kLCBmb3JPbmNlKSA9PiB1aS5vbmNlLm1hcmsoa2luZHMuZWwsICdLaW5kJywgZm9yT25jZSA9PT0gdHJ1ZSksXG4gIH0pO1xuXG4gIGNvbnN0IHN3aXRjaGVzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1N3aXRjaGVzIGFuZCBzbGlkZXJzJyk7XG4gIGNvbnN0IHRvZ2dsZXMgPSB1aS50b29sYmFyKHN3aXRjaGVzLCB7IGxhYmVsOiAnU3dpdGNoZXMnIH0pO1xuICB1aS50b2dnbGUodG9nZ2xlcywgeyB2YWx1ZTogdHJ1ZSwgbGFiZWw6ICdTaG93IGZpbmlzaGVkIGl0ZW1zJyB9KTtcbiAgdWkudG9nZ2xlKHRvZ2dsZXMsIHsgdmFsdWU6IGZhbHNlLCBsYWJlbDogJ1N5bmMgaXRlbXMnLCBkaXNhYmxlZDogdHJ1ZSB9KTtcbiAgdWkuc2xpZGVyKHVpLmZpZWxkKHN3aXRjaGVzLCB7IGxhYmVsOiAnSXRlbXMgcGVyIHBhZ2UnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyBtaW46IDEwLCBtYXg6IDUwLCBzdGVwOiA1LCB2YWx1ZTogMjUsIGxhYmVsOiAnSXRlbXMgcGVyIHBhZ2UnLCBvbkNoYW5nZTogKCkgPT4ge30gfSk7XG5cbiAgY29uc3QgbGlzdHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTGlzdHMgdG8gcGljayBmcm9tJyk7XG4gIHVpLmNoZWNrTGlzdCh1aS5maWVsZChsaXN0cywgeyBsYWJlbDogJ1Nob3cga2luZHMnLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbXG4gICAgICB7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlcycsIGRldGFpbDogJ01hcmtkb3duIGZpbGVzIGluIHRoaXMgcHJvamVjdCcgfSxcbiAgICAgIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmtzJyB9LFxuICAgICAgeyB2YWx1ZTogJ2ZpbGUnLCB0ZXh0OiAnRmlsZXMnLCBkZXRhaWw6ICdOb3Qgc3VwcG9ydGVkIHlldCcsIGRpc2FibGVkOiB0cnVlIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSxcbiAgfSk7XG4gIHVpLmNob2ljZUxpc3QodWkuZmllbGQobGlzdHMsIHsgbGFiZWw6ICdPcGVuIGl0ZW1zIGluJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgaW5kaWNhdG9yOiAncmFkaW8nLFxuICAgIG9wdGlvbnM6IFtcbiAgICAgIHsgdmFsdWU6ICd0YWInLCB0ZXh0OiAnQSBuZXcgdGFiJywgZGV0YWlsOiAnS2VlcHMgdGhpcyB2aWV3IG9wZW4nLCBpY29uOiAncGx1cy1zcXVhcmUnLCB0YWc6ICdEZWZhdWx0Jywga2V5OiAnMScgfSxcbiAgICAgIHsgdmFsdWU6ICdzcGxpdCcsIHRleHQ6ICdBIHNwbGl0JywgaWNvbjogJ2NvbHVtbnMtMicsIGtleTogJzInIH0sXG4gICAgICB7IHZhbHVlOiAnd2luZG93JywgdGV4dDogJ0EgbmV3IHdpbmRvdycsIGljb246ICdhcHAtd2luZG93Jywga2V5OiAnMycsIGRpc2FibGVkOiB0cnVlIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogJ3RhYicsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcblxuICBjb25zdCBncmlkcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdJY29uIGFuZCBjb2xvdXIgZ3JpZHMnKTtcbiAgdWkucGlja2VyR3JpZCh1aS5maWVsZChncmlkcywgeyBsYWJlbDogJ0ljb24nLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbJ2ZvbGRlcicsICdzdGFyJywgJ2Jvb2snLCAnbXVzaWMnLCAnY29kZSddLm1hcCgobmFtZSkgPT4gKHsgdmFsdWU6IG5hbWUsIGxhYmVsOiBuYW1lLCBpY29uOiBuYW1lIH0pKSxcbiAgICB2YWx1ZTogJ2ZvbGRlcicsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcbiAgdWkucGlja2VyR3JpZCh1aS5maWVsZChncmlkcywgeyBsYWJlbDogJ0NvbG91cicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFsncmVkJywgJ29yYW5nZScsICdncmVlbicsICdibHVlJywgJ3B1cnBsZSddLm1hcCgobmFtZSkgPT4gKHsgdmFsdWU6IG5hbWUsIGxhYmVsOiBuYW1lLCBjb2xvcjogYHZhcigtLWNvbG9yLSR7bmFtZX0pYCB9KSksXG4gICAgdmFsdWU6ICdibHVlJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuXG4gIGNvbnN0IGNvbXBvc2UgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ29tcG9zZXInKTtcbiAgdWkuY29tcG9zZXIoY29tcG9zZSwge1xuICAgIHBsYWNlaG9sZGVyOiAnQWRkIGEgY29tbWVudCcsIGhpbnQ6ICdFbnRlciBzZW5kcywgU2hpZnQrRW50ZXIgc3RhcnRzIGEgbmV3IGxpbmUuJyxcbiAgICBvbkF0dGFjaDogKCkgPT4gW3sgbmFtZTogJ25vdGVzLm1kJyB9XSxcbiAgICBvblN1Ym1pdDogKHRleHQpID0+IHZvaWQgdWkubm90aWNlKGBTZW50OiAke3RleHR9YCksXG4gIH0pO1xuXG4gIC8vIE1hcmtkb3duIHRoYXQgaXMgbm90IGEgZmlsZSBpcyB3cml0dGVuIGluIHRoZSBhcHAncyBvd24gZWRpdG9yLCBub3QgaW4gYSB0ZXh0IGJveC5cbiAgY29uc3QgbWFya2Rvd24gPSB1aS5maWVsZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTWFya2Rvd24nKSwgeyBsYWJlbDogJ05vdGVzJywgaGludDogJ01hcmtkb3duIHdvcmtzLicsIGZpbGw6IHRydWUgfSk7XG4gIGNvbnN0IG5vdGVzID0gdWkubWFya2Rvd25GaWVsZChhcHAsIG1hcmtkb3duLmNvbnRyb2wsIHsgdmFsdWU6ICdSZWFkIHRoZSAqKmZpcnN0KiogY2hhcHRlci5cXG5cXG4tIFsgXSB0YWtlIG5vdGVzJywgcm93czogMyB9KTtcbiAgcmV0dXJuICgpID0+IG5vdGVzLmRlc3Ryb3koKTtcbn1cbiIsICIvLyBBIHRvb2xiYXIgb3ZlciB0aGUgaXRlbXMsIHNob3duIGFzIGdyb3VwZWQgbGlzdCByb3dzIG9yIGFzIGEgdGFibGUuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTLCBzdGF0dXNPZiwgdHlwZSBJdGVtIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgaXRlbVRhYmxlLCBvcGVuSXRlbSB9IGZyb20gJy4uL2l0ZW0tcGFydHMnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW1GaWx0ZXIge1xuICBxdWVyeTogc3RyaW5nO1xuICBraW5kOiBzdHJpbmc7XG4gIGxheW91dDogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0l0ZW1zKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGZpbHRlcjogSXRlbUZpbHRlcik6IHZvaWQge1xuICBjb25zdCBiYXIgPSB1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnSXRlbSBmaWx0ZXJzJyB9KTtcbiAgdWkuc2VhcmNoSW5wdXQoYmFyLCB7XG4gICAgcGxhY2Vob2xkZXI6ICdTZWFyY2ggaXRlbXMnLCB2YWx1ZTogZmlsdGVyLnF1ZXJ5LFxuICAgIG9uU2VhcmNoOiAocSkgPT4ge1xuICAgICAgZmlsdGVyLnF1ZXJ5ID0gcTtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgdWkuZHJvcGRvd24oYmFyLCB7XG4gICAgbGFiZWw6ICdLaW5kJywgY29tcGFjdDogdHJ1ZSwgdmFsdWU6IGZpbHRlci5raW5kLFxuICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnYWxsJywgdGV4dDogJ0FsbCBraW5kcycgfSwgeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZXMnIH0sIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmtzJyB9XSxcbiAgICBvbkNoYW5nZTogKGtpbmQpID0+IHtcbiAgICAgIGZpbHRlci5raW5kID0ga2luZDtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgdWkuc2VnbWVudGVkKGJhciwge1xuICAgIGxhYmVsOiAnVmlldzonLCB2YWx1ZTogZmlsdGVyLmxheW91dCxcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2xpc3QnLCB0ZXh0OiAnTGlzdCcgfSwgeyB2YWx1ZTogJ3RhYmxlJywgdGV4dDogJ1RhYmxlJyB9XSxcbiAgICBvbkNoYW5nZTogKGxheW91dCkgPT4ge1xuICAgICAgZmlsdGVyLmxheW91dCA9IGxheW91dDtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgLy8gYGhlbC10b29sYmFyLWVuZGAgcHVzaGVzIGEgYnV0dG9uIHRvIHRoZSBmYXIgZW5kIG9mIGEgdG9vbGJhci5cbiAgdWkuYnV0dG9uKGJhciwgeyB0ZXh0OiAnQWRkIGl0ZW0nLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KS5lbC5jbGFzc0xpc3QuYWRkKCdoZWwtdG9vbGJhci1lbmQnKTtcblxuICBjb25zdCBsaXN0ID0gZWwuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSAoKTogdm9pZCA9PiB7XG4gICAgbGlzdC5lbXB0eSgpO1xuICAgIGNvbnN0IHEgPSBmaWx0ZXIucXVlcnkudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBpdGVtcyA9IHBsdWdpbi5kYXRhLml0ZW1zLmZpbHRlcigoaSkgPT4gaS5uYW1lLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkgJiYgKGZpbHRlci5raW5kID09PSAnYWxsJyB8fCBpLmtpbmQgPT09IGZpbHRlci5raW5kKSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUobGlzdCwgcGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoID8gJ05vIGl0ZW1zIG1hdGNoLicgOiAnTm8gaXRlbXMgeWV0LicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoZmlsdGVyLmxheW91dCA9PT0gJ3RhYmxlJykgaXRlbVRhYmxlKGxpc3QsIHBsdWdpbiwgaXRlbXMpO1xuICAgIGVsc2UgZHJhd0dyb3VwcyhsaXN0LCBwbHVnaW4sIGl0ZW1zKTtcbiAgfTtcbiAgZHJhdygpO1xufVxuXG5mdW5jdGlvbiBkcmF3R3JvdXBzKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGl0ZW1zOiBJdGVtW10pOiB2b2lkIHtcbiAgY29uc3QgZGV0YWlsZWQgPSBwbHVnaW4uZGF0YS5kZW5zaXR5ID09PSAnZGV0YWlsZWQnO1xuICBmb3IgKGNvbnN0IHN0YXR1cyBvZiBTVEFUVVNFUykge1xuICAgIGNvbnN0IHJvd3MgPSBpdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGlmICghcm93cy5sZW5ndGgpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IHJvd3MubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiByb3dzKSB7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgICAgdGl0bGU6IGl0ZW0ubmFtZSxcbiAgICAgICAgZG90OiB7IHRvbmU6IHN0YXR1c09mKGl0ZW0pLnRvbmUsIGxhYmVsOiBzdGF0dXNPZihpdGVtKS50ZXh0IH0sXG4gICAgICAgIHRhZzogaXRlbS5waW5uZWQgPyAnUGlubmVkJyA6IHVuZGVmaW5lZCxcbiAgICAgICAgbWV0YTogaXRlbS5raW5kLFxuICAgICAgICAvLyBUaGUgZGV0YWlsZWQgZGVuc2l0eSBhZGRzIGEgc2Vjb25kIGxpbmUgYW5kIGEgbGluZSBvZiBjaGlwcy5cbiAgICAgICAgc3ViOiBkZXRhaWxlZCA/IGAke3N0YXR1c09mKGl0ZW0pLnRleHR9IFx1MDBCNyBhZGRlZCBmcm9tIHRoZSBzYW1wbGVgIDogdW5kZWZpbmVkLFxuICAgICAgICBjaGlwczogZGV0YWlsZWQgJiYgaXRlbS5waW5uZWQgPyBbeyB0ZXh0OiAncGlubmVkJywgdG9uZTogJ2FjY2VudCcgfSwgaXRlbS5raW5kXSA6IHVuZGVmaW5lZCxcbiAgICAgICAgYWN0aW9uczogW3sgaWNvbjogJ3BlbmNpbCcsIGxhYmVsOiAnUmVuYW1lJywgaWQ6ICdyZW5hbWUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5yZW5hbWUoaXRlbSkgfV0sXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgdGVsbCB0aGUgdXNlciBob3cgdGhpbmdzIHN0YW5kOiBtZXNzYWdlcywgbGFiZWxzLCByZWFkaW5ncywgYW5kIHdoYXQgdG8gc2hvdyB3aXRoIG5vdGhpbmcgdG8gc2hvdy5cbmltcG9ydCB7IHVpLCB0eXBlIFRvbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb3VudCB9IGZyb20gJy4uL2RhdGEnO1xuXG5jb25zdCBUT05FUzogVG9uZVtdID0gWydkZWZhdWx0JywgJ2FjY2VudCcsICdzdWNjZXNzJywgJ3dhcm5pbmcnLCAnZGFuZ2VyJ107XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3U3RhdHVzKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICB1aS5oZXJvKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdIZXJvJyksIHtcbiAgICB0aXRsZTogJ1BsYW4geW91ciBnYXJkZW4nLFxuICAgIGxlYWQ6ICdCZWRzLCBzZWVkcyBhbmQgYSBjYWxlbmRhciwgZnJvbSB5b3VyIG5vdGVzLicsXG4gICAgYWN0aW9uczogW3sgdGV4dDogJ0dldCBzdGFydGVkJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnR2V0IHN0YXJ0ZWQnKSB9LCB7IHRleHQ6ICdTZWUgcHJpY2luZycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdTZWUgcHJpY2luZycpIH1dLFxuICB9KTtcblxuICBjb25zdCBjYWxsb3V0cyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYWxsb3V0cycpO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdpbmZvJywgdGV4dDogJ0l0ZW1zIGFyZSBzYXZlZCBpbiB0aGlzIHByb2plY3QuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnYWNjZW50JywgdGV4dDogJzIgaXRlbXMgYXJlIHdhaXRpbmcgZm9yIHlvdS4nLCBhY3Rpb246IHsgdGV4dDogJ1JldmlldycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdOb3RoaW5nIHRvIHJldmlldy4nKSB9IH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdzdWNjZXNzJywgdGV4dDogJ0V2ZXJ5dGhpbmcgaXMgdXAgdG8gZGF0ZS4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICd3YXJuaW5nJywgdGV4dDogJ1RoaXMgbGluayBoYXMgbm90IGJlZW4gY2hlY2tlZCBmb3IgYSBtb250aC4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdkYW5nZXInLCB0ZXh0OiAnQ291bGQgbm90IHJlYWNoIHRoZSBzZXJ2ZXIuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnYWNjZW50Jywgc29saWQ6IHRydWUsIHRleHQ6ICdBbiBhZ2VudCBpcyB3YWl0aW5nIG9uIHlvdS4nIH0pO1xuXG4gIC8vIEEgc2V0dGluZ3Mgcm93J3MgY29udHJvbCBhcmVhIGxheXMgc21hbGwgdGhpbmdzIG91dCBzaWRlIGJ5IHNpZGUuIChgdWkudG9vbGJhcmAgaXMgZm9yIGNvbnRyb2xzLilcbiAgY29uc3QgbGFiZWxzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0JhZGdlcywgZG90cywgY291bnRzLCBjaGlwcywgYXZhdGFycywgc3dhdGNoZXMgYW5kIGEgUVIgY29kZScpO1xuICBjb25zdCByb3cgPSAobmFtZTogc3RyaW5nKSA9PiBuZXcgdWkuc2V0dGluZ3Mucm93KGxhYmVscykuc2V0TmFtZShuYW1lKS5jb250cm9sRWw7XG4gIHVpLnNldHRpbmdzLnRpcChuZXcgdWkuc2V0dGluZ3Mucm93KGxhYmVscykuc2V0TmFtZSgnUm93IHdpdGggYSB0aXAnKS5zZXREZXNjKCdPbmx5IHRoZSBzaG9ydCBsaW5lIHNob3dzLicpLm5hbWVFbCwgJ0xvbmcgZGV0YWlsIGdvZXMgaW4gdGhpcyBpbmZvIGljb24uJyk7XG4gIGNvbnN0IGJhZGdlcyA9IHJvdygnQmFkZ2VzJyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuYmFkZ2UoYmFkZ2VzLCB0b25lLCB0b25lKTtcbiAgY29uc3QgZG90cyA9IHJvdygnU3RhdHVzIGRvdHMnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5zdGF0dXNEb3QoZG90cywgdG9uZSwgdG9uZSk7XG4gIHVpLnN0YXR1c0RvdChkb3RzLCAnd2FybmluZycsICdXYWl0aW5nIGZvciB5b3UnLCB7IHB1bHNlOiB0cnVlIH0pO1xuICBjb25zdCB3b3JkcyA9IHJvdygnU3RhdHVzIHRleHQnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5zdGF0dXNUZXh0KHdvcmRzLCB0b25lLCB0b25lKTtcbiAgY29uc3QgY291bnRzID0gcm93KCdDb3VudHMnKTtcbiAgdWkuY291bnRCYWRnZShjb3VudHMsIDMsIHsgbGFiZWw6ICd1bnJlYWQnIH0pO1xuICB1aS5jb3VudEJhZGdlKGNvdW50cywgMTIsIHsgbGFiZWw6ICd3YWl0aW5nJywgdG9uZTogJ2RhbmdlcicsIGljb246ICdjaXJjbGUtaGVscCcgfSk7XG4gIGNvbnN0IGNoaXBzID0gcm93KCdDaGlwcycpO1xuICB1aS5jaGlwKGNoaXBzLCAncHJvamVjdCcpO1xuICB1aS5jaGlwKGNoaXBzLCAnZHJhZnQnLCB7IHRvbmU6ICdhY2NlbnQnLCBvblJlbW92ZTogKCkgPT4ge30gfSk7XG4gIHVpLmNoaXAoY2hpcHMsICdicm9rZW4nLCB7IHRvbmU6ICdkYW5nZXInIH0pO1xuICBjb25zdCBwZW9wbGUgPSByb3coJ0F2YXRhcnMnKTtcbiAgZm9yIChjb25zdCBzaXplIG9mIFsnc21hbGwnLCAnbWVkaXVtJywgJ2xhcmdlJ10gYXMgY29uc3QpIHVpLmF2YXRhcihwZW9wbGUsIHsgdGV4dDogJ0FkYSBMb3ZlbGFjZScsIHNpemUgfSk7XG4gIHVpLmF2YXRhcihwZW9wbGUsIHsgdGV4dDogJyszJyB9KTtcbiAgY29uc3QgdmFsdWVzID0gcm93KCdTd2F0Y2hlcycpO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdjb2xvcicsIHZhbHVlOiAndmFyKC0taW50ZXJhY3RpdmUtYWNjZW50KScsIGxhYmVsOiAnLS1pbnRlcmFjdGl2ZS1hY2NlbnQnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdyYWRpdXMnLCB2YWx1ZTogJ3ZhcigtLXJhZGl1cy1tKScsIGxhYmVsOiAnLS1yYWRpdXMtbScgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3NoYWRvdycsIHZhbHVlOiAndmFyKC0tc2hhZG93LXMpJywgbGFiZWw6ICctLXNoYWRvdy1zJyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnc2l6ZScsIHZhbHVlOiAndmFyKC0tc2l6ZS00LTYpJywgbGFiZWw6ICctLXNpemUtNC02JyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnZm9udC1mYW1pbHknLCB2YWx1ZTogJ3ZhcigtLWZvbnQtbW9ub3NwYWNlKScsIGxhYmVsOiAnLS1mb250LW1vbm9zcGFjZScgfSk7XG4gIC8vIEEgSGVsZW5pdGUgZnJvbSBiZWZvcmUgdGhpcyBwYXJ0IGRvZXMgbm90IGhhdmUgaXQuXG4gIGlmICh1aS5xckNvZGUpIHVpLnFyQ29kZShyb3coJ1FSIGNvZGUnKSwgeyB0ZXh0OiAnaHR0cHM6Ly9oZWxlbml0ZS5hcHAnLCBsYWJlbDogJ09wZW4gaGVsZW5pdGUuYXBwIG9uIHlvdXIgcGhvbmUnIH0pO1xuXG4gIGNvbnN0IHJlYWRpbmdzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01ldGVycycpO1xuICAvLyBPbmUgdG8gYSByb3csIHNvIHRoYXQgdGhleSBmaXQgaW4gYSBuYXJyb3cgcGFuZS5cbiAgY29uc3QgaW5saW5lID0gKG5hbWU6IHN0cmluZykgPT4gbmV3IHVpLnNldHRpbmdzLnJvdyhyZWFkaW5ncykuc2V0TmFtZShuYW1lKS5jb250cm9sRWw7XG4gIHVpLm1ldGVyKGlubGluZSgnSW5saW5lJyksIHsgbGFiZWw6ICdTdG9yYWdlJywgdmFsdWU6IDMwLCB0ZXh0OiAnMzAlJywgdG9uZTogJ3N1Y2Nlc3MnIH0pO1xuICB1aS5tZXRlcihpbmxpbmUoJ0lubGluZSwgbmVhcmx5IGZ1bGwnKSwgeyBsYWJlbDogJ1F1b3RhJywgdmFsdWU6IDc1LCB0ZXh0OiAnNzUlJywgdG9uZTogJ3dhcm5pbmcnIH0pO1xuICB1aS5tZXRlcihyZWFkaW5ncywgeyBsYXlvdXQ6ICdzdGFja2VkJywgbGFiZWw6ICdNb250aGx5IGJ1ZGdldCcsIHZhbHVlOiA5NiwgdGV4dDogJyQ0OCBvZiAkNTAnLCBzdWI6ICdyZXNldHMgaW4gMyBkYXlzJywgdG9uZTogJ2RhbmdlcicgfSk7XG5cbiAgY29uc3QgYWRkZWQgPSBbMiwgNSwgMywgMCwgNiwgOCwgNCwgNywgMSwgOV0ubWFwKCh2YWx1ZSwgaSkgPT4gKHsgZGF5OiBgTm92ICR7aSArIDEyfWAsIHZhbHVlIH0pKTtcbiAgY29uc3QgY2hhcnQgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQmFyIGNoYXJ0Jyk7XG4gIHVpLmJhckNoYXJ0KGNoYXJ0LCB7XG4gICAgbGFiZWw6ICdJdGVtcyBhZGRlZCBwZXIgZGF5JyxcbiAgICBidWNrZXRzOiBhZGRlZC5tYXAoKHsgZGF5LCB2YWx1ZSB9KSA9PiAoeyBrZXk6IGRheSwgdmFsdWUsIHRpdGxlOiBgJHtkYXl9OiAke2NvdW50KHZhbHVlLCAnaXRlbScpfWAgfSkpLFxuICB9KTtcbiAgLy8gQSBjaGFydCBpcyByZWFkIGFzIG9uZSBpbWFnZTogcHV0IHRoZSBmaWd1cmVzIHRoYXQgbWF0dGVyIGluIHRleHQgYmVzaWRlIGl0LlxuICBjb25zdCBtb3N0ID0gYWRkZWQucmVkdWNlKChhLCBiKSA9PiAoYi52YWx1ZSA+IGEudmFsdWUgPyBiIDogYSkpO1xuICBjb25zdCB0b3RhbCA9IGFkZGVkLnJlZHVjZSgoc3VtLCBkKSA9PiBzdW0gKyBkLnZhbHVlLCAwKTtcbiAgdWkuc3RhdHVzVGV4dChjaGFydCwgYCR7Y291bnQodG90YWwsICdpdGVtJyl9IGFkZGVkOyB0aGUgbW9zdCwgJHttb3N0LnZhbHVlfSwgb24gJHttb3N0LmRheX0uYCk7XG5cbiAgY29uc3Qgd2FpdGluZyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdMb2FkaW5nJyk7XG4gIHVpLmxvYWRpbmdTdGF0ZSh3YWl0aW5nLCAnTG9hZGluZyBpdGVtc1x1MjAyNicpO1xuICB1aS5sb2FkaW5nU3RhdGUod2FpdGluZywgJ0ltcG9ydGluZycsIHsgcHJvZ3Jlc3M6IDAuNCB9KTtcbiAgLy8gQSB2aWV3IHRoYXQgcmVkcmF3cyB3aGlsZSBpdCB3YWl0cyBrZWVwcyBvbmUgbGluZSwgc28gdGhlIGRlbGF5IGJlZm9yZSBpdCBzaG93cyBpcyBub3Qgc3RhcnRlZCBhZ2Fpbi5cbiAgdWkubG9hZGluZ0xpbmUoKS5kcmF3KHdhaXRpbmcsICdSZWFkaW5nIGl0ZW1zXHUyMDI2Jyk7XG5cbiAgdWkuZW1wdHlTdGF0ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRW1wdHkgc3RhdGUnKSwgJ05vIGl0ZW1zIHlldC4nKTtcbiAgdWkuZXJyb3JTdGF0ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRXJyb3Igc3RhdGUnKSwgJ0NvdWxkIG5vdCBsb2FkIHRoZSBpdGVtcy4nLCAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVHJ5aW5nIGFnYWluLicpKTtcbiAgY29uc3Qgc21hbGwgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSW5saW5lIHN0YXRlcywgZm9yIGEgc2V0dGluZ3MgbGlzdCcpO1xuICB1aS5lbXB0eVN0YXRlKHNtYWxsLCAnTm8gYWNjb3VudHMgeWV0LicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gIHVpLmVycm9yU3RhdGUoc21hbGwsICdDb3VsZCBub3QgY29ubmVjdC4nLCAoKSA9PiB7fSwgeyB2YXJpYW50OiAnaW5saW5lJywgcmV0cnlMYWJlbDogJ1JlY29ubmVjdCcgfSk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFHQSxJQUFBQSxtQkFBdUI7QUFHdkIsSUFBQUMsb0JBQTBDOzs7QUNrQm5DLElBQU0sV0FBbUY7QUFBQSxFQUM5RixFQUFFLElBQUksUUFBUSxNQUFNLFNBQVMsTUFBTSxVQUFVO0FBQUEsRUFDN0MsRUFBRSxJQUFJLFNBQVMsTUFBTSxTQUFTLE1BQU0sU0FBUztBQUFBLEVBQzdDLEVBQUUsSUFBSSxRQUFRLE1BQU0sUUFBUSxNQUFNLFVBQVU7QUFDOUM7QUFHTyxJQUFNLFFBQVEsQ0FBQyxHQUFXLFNBQWlCLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxNQUFNLElBQUksS0FBSyxHQUFHO0FBRTVFLElBQU0sV0FBVyxDQUFDLFNBQWUsU0FBUyxLQUFLLENBQUMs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LE1BQU8sRUFBRSxLQUFLLElBQUksT0FBTztBQUFBLElBQ3RDLENBQUM7QUFDRCxRQUFJLFNBQVMsS0FBTTtBQUNuQixTQUFLLE9BQU8sS0FBSyxLQUFLO0FBQ3RCLFVBQU0sS0FBSyxLQUFLO0FBQUEsRUFDbEI7QUFBQSxFQUVBLE1BQU0sT0FBTyxNQUEyQjtBQUN0QyxTQUFLLEtBQUssUUFBUSxLQUFLLEtBQUssTUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU8sS0FBSyxFQUFFO0FBQ2hFLFVBQU0sS0FBSyxLQUFLO0FBQ2hCLHlCQUFHLE9BQU8sV0FBVyxLQUFLLElBQUksSUFBSSxFQUFFLE1BQU0sVUFBVSxDQUFDO0FBQUEsRUFDdkQ7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImNvdW50IiwgImNhcmQiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAibmFtZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
