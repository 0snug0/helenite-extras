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
  return () => orb.destroy();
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
  import_helenite7.ui.dropdown(kind.control, { options: [{ value: "note", text: "Note" }, { value: "link", text: "Link" }], value: "note" });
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
  const labels = import_helenite9.ui.settings.section(el, "Badges, dots, counts, chips, avatars and swatches");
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
  const readings = import_helenite9.ui.settings.section(el, "Meters");
  const inline = new import_helenite9.ui.settings.row(readings).setName("Inline").controlEl;
  import_helenite9.ui.meter(inline, { label: "Storage", value: 30, text: "30%", tone: "success" });
  import_helenite9.ui.meter(inline, { label: "Quota", value: 75, text: "75%", tone: "warning" });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG4gIC8qKiBXaGVyZSB0aGUgZmxvYXRpbmcgYnV0dG9uJ3MgdGFiIHN0YW5kcyBhbG9uZyB0aGUgZWRnZS4gKi9cbiAgdGFiQXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gICAgdGFiQXQ6IHMudGFiQXQsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgY29uc3QgbGluZXMgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1R3by1saW5lIHJvd3MnKVxuICAgICAgLnNldERlc2MoJ1Nob3cgZGV0YWlscyB1bmRlciBlYWNoIGl0ZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJykub25DaGFuZ2UoKG9uKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLmRlbnNpdHkgPSBvbiA/ICdkZXRhaWxlZCcgOiAnY29tcGFjdCc7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pKTtcbiAgICAvLyBOYW1lcyB0aGUgc2F2ZWQga2V5LCBzbyBhIHByb2plY3QgbWF5IHNldCB0aGlzIHJvdyBmb3IgaXRzZWxmLlxuICAgIHVpLnNldHRpbmdzLnNhdmVzKGxpbmVzLCBwbHVnaW4sICdkZW5zaXR5JywgJ2NvbXBhY3QnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1N5bmMnKVxuICAgICAgLnNldERlc2MoJ05vdCBhdmFpbGFibGUgaW4gdGhpcyBzYW1wbGUuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb24oJ29mZicsICdPZmYnKSlcbiAgICAgIC5zZXREaXNhYmxlZCh0cnVlKTtcblxuICAgIGNvbnN0IGFjY2VzcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBY2Nlc3MnLCB7IGRlc2M6ICdEZW1vIHZhbHVlczogbm90aGluZyBpcyBzaGFyZWQuJyB9KTtcbiAgICBjb25zdCBjYXJkID0gdWkuc2V0dGluZ3MuY2FyZChhY2Nlc3MsIHsgbmFtZTogJ0l0ZW0gc3luYycsIGRlc2M6ICdzYW1wbGUnLCBpY29uOiAncmVmcmVzaC1jdycsIHN0YXR1czogeyB0ZXh0OiAnTm90IGNvbm5lY3RlZCcsIHRvbmU6ICd3YXJuaW5nJyB9IH0pO1xuICAgIHVpLmFjdGlvbihjYXJkLmhlYWQuY29udHJvbEVsLCAncmVjb25uZWN0JywgeyBvbkNsaWNrOiAoKSA9PiBjYXJkLnNldFN0YXR1cyh7IHRleHQ6ICdDb25uZWN0ZWQnLCB0b25lOiAnc3VjY2VzcycgfSkgfSk7XG4gICAgdWkuc2V0dGluZ3MudmF1bHRTY29wZShjYXJkLmJvZHksIHtcbiAgICAgIHZhbHVlOiBwbHVnaW4uZGF0YS5zY29wZSxcbiAgICAgIHZhdWx0czogW3sgaWQ6ICd3b3JrJywgbmFtZTogJ1dvcmsnIH0sIHsgaWQ6ICdub3RlcycsIG5hbWU6ICdOb3RlcycgfSwgeyBpZDogJ29sZCcsIG5hbWU6ICdBcmNoaXZlJywgZGlzYWJsZWQ6ICdDbG9zZWQgcHJvamVjdCcgfV0sXG4gICAgICBjb25maXJtQWxsOiAoKSA9PiB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnQWxsb3cgYWxsIHByb2plY3RzJywgbWVzc2FnZTogJ0xldCBldmVyeSBwcm9qZWN0IHVzZSBpdGVtIHN5bmM/JywgYWN0aW9uOiAnQWxsb3cgYWxsJyB9KSxcbiAgICAgIG9uQ2hhbmdlOiAoc2NvcGUpID0+IHtcbiAgICAgICAgcGx1Z2luLmRhdGEuc2NvcGUgPSBzY29wZTtcbiAgICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyUHJvamVjdHModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Byb2plY3RzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2F2ZWQuJyB9KSk7XG4gIH1cblxuICAvKiogVGhlIHR3byBwYXJ0cyB0aGF0IHNheSB3aGljaCBwcm9qZWN0LiBgPy5gOiBhIEhlbGVuaXRlIGZyb20gYmVmb3JlIERlY2VtYmVyIDIwMjYgZG9lcyBub3QgaGF2ZSB0aGVtLiAqL1xuICBwcml2YXRlIHJlbmRlclByb2plY3RzKHJvd3M6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgZmlsdGVyID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyb3dzKS5zZXROYW1lKCdQcm9qZWN0IGZpbHRlcicpLnNldERlc2MoJ0ZpcnN0IGluIHRoZSBoZWFkZXIgb2YgYSBwYWdlIHRoYXQgaG9sZHMgbW9yZSB0aGFuIG9uZSBwcm9qZWN0LicpO1xuICAgIGNvbnN0IGRyYXdGaWx0ZXIgPSAodmFsdWU6ICd0aGlzJyB8ICdhbGwnKTogdm9pZCA9PiB7XG4gICAgICBmaWx0ZXIuY29udHJvbEVsLmVtcHR5KCk7XG4gICAgICB1aS5wcm9qZWN0RmlsdGVyPy4oZmlsdGVyLmNvbnRyb2xFbCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgdmFsdWUsIG9uQ2hhbmdlOiBkcmF3RmlsdGVyIH0pO1xuICAgIH07XG4gICAgZHJhd0ZpbHRlcigndGhpcycpO1xuXG4gICAgLy8gQSBwbHVnaW4ncyBvd24gc2V0dGluZ3MgbmVlZCBubyBjb2RlIGZvciB0aGlzOiB0YWcgdGhlaXIga2V5cyBpbiB0aGUgbWFuaWZlc3QncyBgaGVsZW5pdGUuc2V0dGluZ3NgLlxuICAgIGNvbnN0IHNvcnQgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpXG4gICAgICAuc2V0TmFtZSgnU29ydCBieScpXG4gICAgICAuc2V0RGVzYygnVGhlIGZvbGRlciBpY29uIHNldHMgdGhpcyByb3cgZm9yIG9uZSBwcm9qZWN0IG9ubHkuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKHsgbmFtZTogJ05hbWUnLCBkdWU6ICdEdWUgZGF0ZScgfSkpO1xuICAgIGNvbnN0IGhlcmUgPSB1aS5zZXR0aW5ncy5vbmx5SGVyZT8uKHNvcnQsIHsgcHJvamVjdDogJ0dhcmRlbicsIG9uOiB0cnVlLCBhbGw6ICdOYW1lJywgb25DaGFuZ2U6IChvbikgPT4gaGVyZT8udXBkYXRlKHsgb24sIGFsbDogJ05hbWUnIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJJdGVtcyhwYWdlOiBIVE1MRWxlbWVudCwgb25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBOb3RoaW5nIGVsc2UgcmVkcmF3cyB0aGUgdGFibGU6IGFmdGVyIGEgZGVsZXRlIGl0IHRha2VzIHRoZSBuZXcgcm93cywgYW5kIHRoZSBzdWItcGFnZSBzdGF5cyBvcGVuLlxuICAgIGNvbnN0IHRhYmxlID0gaXRlbVRhYmxlKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLnBsdWdpbi5kYXRhLml0ZW1zLCAoKSA9PiB7XG4gICAgICB0YWJsZS5zZXRSb3dzKHRoaXMucGx1Z2luLmRhdGEuaXRlbXMpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgbW9yZSB0aGFuIG9uZSBwYWdlIGRyYXdzIGZvciBhbiBpdGVtOiBpdHMgdGFibGUsIGl0cyBtZW51IGFuZCBpdHMgZGV0YWlscyBkaWFsb2cuXG5pbXBvcnQgeyB1aSwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuLyoqIGBvblJlbW92ZWRgIHJ1bnMgYWZ0ZXIgYSBkZWxldGUsIGZvciBhIHRhYmxlIHRoYXQgbm90aGluZyBlbHNlIHJlZHJhd3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRhYmxlKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIHJvd3M6IEl0ZW1bXSwgb25SZW1vdmVkPzogKCkgPT4gdm9pZCkge1xuICByZXR1cm4gdWkudGFibGU8SXRlbT4oZWwsIHtcbiAgICBjb2x1bW5zOiBbXG4gICAgICB7IGtleTogJ25hbWUnLCB0aXRsZTogJ05hbWUnLCBjZWxsOiAocikgPT4gci5uYW1lIH0sXG4gICAgICB7IGtleTogJ2tpbmQnLCB0aXRsZTogJ0tpbmQnLCBmaXQ6IHRydWUsIGNlbGw6IChyLCB0ZCkgPT4gdm9pZCB1aS5iYWRnZSh0ZCwgci5raW5kKSB9LFxuICAgICAgeyBrZXk6ICdzdGF0dXMnLCB0aXRsZTogJ1N0YXR1cycsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQodGQsIHN0YXR1c09mKHIpLnRleHQsIHN0YXR1c09mKHIpLnRvbmUpIH0sXG4gICAgXSxcbiAgICByb3dzLFxuICAgIGVtcHR5OiAnTm8gaXRlbXMgeWV0LicsXG4gICAgLy8gYGRlbGV0ZWAgYXNrcyBiZWZvcmUgaXQgcnVucywgbmFtaW5nIHRoZSBpdGVtLlxuICAgIGFjdGlvbnM6IChyLCBjZWxsKSA9PiB2b2lkIHVpLmFjdGlvbihjZWxsLCAnZGVsZXRlJywge1xuICAgICAgYXBwOiBwbHVnaW4uYXBwLCBzdWJqZWN0OiByLm5hbWUsXG4gICAgICBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5yZW1vdmUocik7XG4gICAgICAgIG9uUmVtb3ZlZD8uKCk7XG4gICAgICB9LFxuICAgIH0pLFxuICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1NZW51KHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdPcGVuJywgaWNvbjogJ3BhbmVsLXJpZ2h0LW9wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSkgfSxcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIC4uLlNUQVRVU0VTLm1hcCgocykgPT4gKHsgdGl0bGU6IHMudGV4dCwgY2hlY2tlZDogaXRlbS5zdGF0dXMgPT09IHMuaWQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgcy5pZCkgfSkpLFxuICAgICdzZXBhcmF0b3InLFxuICAgIHtcbiAgICAgIHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0ocGx1Z2luLmFwcCwge1xuICAgICAgICB0aXRsZTogYERlbGV0ZSAke2l0ZW0ubmFtZX1gLCBtZXNzYWdlOiBgRGVsZXRlICR7aXRlbS5uYW1lfT8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBwbHVnaW4ucmVtb3ZlKGl0ZW0pLFxuICAgICAgfSksXG4gICAgfSxcbiAgXTtcbn1cblxuLyoqIEEgZGlhbG9nIHdpdGggdGhlIGNvbnRlbnQgb24gdGhlIGxlZnQgYW5kIGl0cyBwcm9wZXJ0aWVzIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvcGVuSXRlbShwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbTogSXRlbSk6IFByb21pc2U8dW5rbm93bj4ge1xuICBsZXQgbmFtZSA9IGl0ZW0ubmFtZTtcbiAgcmV0dXJuIHVpLmRpYWxvZyhwbHVnaW4uYXBwLCB7XG4gICAgdGl0bGU6ICdFZGl0IGl0ZW0nLFxuICAgIHdpZHRoOiAnd2lkZScsXG4gICAgcmVuZGVyOiAoYm9keSwgY3R4KSA9PiB7XG4gICAgICBjb25zdCB7IG1haW4sIHNpZGUgfSA9IGN0eC5zaWRlUGFuZWwoKTtcbiAgICAgIHVpLnRleHRJbnB1dCh1aS5maWVsZChtYWluLCB7IGxhYmVsOiAnTmFtZScsIGZpbGw6IHRydWUgfSkuY29udHJvbCwgeyB2YWx1ZTogbmFtZSwgb25JbnB1dDogKHYpID0+IChuYW1lID0gdikgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgICAgIHsga2V5OiAnS2luZCcsIHZhbHVlOiBpdGVtLmtpbmQgfSxcbiAgICAgICAgeyBrZXk6ICdTdGF0dXMnLCB2YWx1ZTogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB7IGtleTogJ1Bpbm5lZCcsIHZhbHVlOiBpdGVtLnBpbm5lZCA/ICdZZXMnIDogJ05vJyB9LFxuICAgICAgXSk7XG4gICAgfSxcbiAgICBhY3Rpb25zOiBbe1xuICAgICAgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jIChjdHgpID0+IHtcbiAgICAgICAgaWYgKCFuYW1lLnRyaW0oKSkgdGhyb3cgbmV3IEVycm9yKCdFbnRlciBhIG5hbWUuJyk7XG4gICAgICAgIGl0ZW0ubmFtZSA9IG5hbWUudHJpbSgpO1xuICAgICAgICBhd2FpdCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgICBjdHguY2xvc2UobnVsbCk7XG4gICAgICB9LFxuICAgIH1dLFxuICB9KTtcbn1cbiIsICIvLyBUaGUgXCJEZXNpZ24tc3lzdGVtIHBhcnRzXCIgdGFiOiBhIHBhbmUgaGVhZGVyLCB0YWJzLCBhbmQgb25lIHBhZ2UgcGVyIHRhYi5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBQYW5lV2F0Y2gsIHR5cGUgVGFic0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgZHJhd0JvYXJkLCBkcmF3Qm9hcmRMaXN0IH0gZnJvbSAnLi9wYWdlcy9ib2FyZCc7XG5pbXBvcnQgeyBkcmF3Q2FyZHMgfSBmcm9tICcuL3BhZ2VzL2NhcmRzJztcbmltcG9ydCB7IGRyYXdEaWFsb2dzIH0gZnJvbSAnLi9wYWdlcy9kaWFsb2dzJztcbmltcG9ydCB7IGRyYXdJbnB1dHMgfSBmcm9tICcuL3BhZ2VzL2lucHV0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbXMsIHR5cGUgSXRlbUZpbHRlciB9IGZyb20gJy4vcGFnZXMvaXRlbXMnO1xuaW1wb3J0IHsgZHJhd1N0YXR1cyB9IGZyb20gJy4vcGFnZXMvc3RhdHVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzYW1wbGUtZGVzaWduLXN5c3RlbSc7XG5cbmV4cG9ydCBjb25zdCBQQUdFUyA9IFtcbiAgeyBpZDogJ2l0ZW1zJywgdGV4dDogJ0l0ZW1zJyB9LFxuICB7IGlkOiAnYm9hcmQnLCB0ZXh0OiAnQm9hcmQnIH0sXG4gIHsgaWQ6ICdpbnB1dHMnLCB0ZXh0OiAnSW5wdXRzJyB9LFxuICB7IGlkOiAnc3RhdHVzJywgdGV4dDogJ1N0YXR1cycgfSxcbiAgeyBpZDogJ2NhcmRzJywgdGV4dDogJ0NhcmRzJyB9LFxuICB7IGlkOiAnZGlhbG9ncycsIHRleHQ6ICdEaWFsb2dzJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFnZUlkID0gKHR5cGVvZiBQQUdFUylbbnVtYmVyXVsnaWQnXTtcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHBhZ2U6IFBhZ2VJZCA9ICdpdGVtcyc7XG4gIHByaXZhdGUgdGFiczogVGFic0hhbmRsZTxQYWdlSWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhbGUgPSBmYWxzZTtcbiAgLyoqIEZyZWVzIHdoYXQgdGhlIGRyYXduIHBhZ2UgaG9sZHMuICovXG4gIHByaXZhdGUgbGVhdmVQYWdlID0gKCkgPT4ge307XG4gIC8qKiBLZXB0IGhlcmUgc28gYSByZWRyYXcgYWZ0ZXIgYSBzYXZlIGRvZXMgbm90IGxvc2UgdGhlIHNlYXJjaCBvciB0aGUgbGF5b3V0LiAqL1xuICBwcml2YXRlIGZpbHRlcjogSXRlbUZpbHRlciA9IHsgcXVlcnk6ICcnLCBraW5kOiAnYWxsJywgbGF5b3V0OiAnbGlzdCcgfTtcbiAgLyoqIFdoaWNoIHBhbmUgdGhlIHZpZXcgaXMgaW46IHRoZSBCb2FyZCBwYWdlIGlzIGEgbGlzdCBpbiBhIHNpZGUgcGFuZWwgb3IgYSBuYXJyb3cgcGFuZS4gKi9cbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0Rlc2lnbi1zeXN0ZW0gcGFydHMnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29tcG9uZW50JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMudGFicyA9IHVpLnRhYnM8UGFnZUlkPih0aGlzLmNvbnRlbnRFbCwge1xuICAgICAgdGFiczogUEFHRVMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucGFnZSA9IGlkO1xuICAgICAgICB0aGlzLmRyYXdQYWdlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIC8vIE9ubHkgdGhlIHBhZ2UgdGhhdCBoYXMgYSBzZWNvbmQgZGVzaWduIGlzIHJlZHJhd24sIHNvIHdoYXQgd2FzIHR5cGVkIG9uIGFub3RoZXIgcGFnZSBzdGF5cy5cbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSB0aGlzLmRyYXdQYWdlKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLndhdGNoPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5sZWF2ZVBhZ2UoKSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogQ2FsbGVkIGFmdGVyIHRoZSB0YWIgaXMgbW92ZWQsIGFtb25nIG90aGVyIHJlc2l6ZXMuICovXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoYXQgc2hvd3MgdGhlIHBsdWdpbidzIGRhdGEsIGFmdGVyIGEgZHJhZyBpZiBvbmUgaXMgdW5kZXIgd2F5LiBUaGUgSW5wdXRzIGFuZCBEaWFsb2dzIHBhZ2VzIGhvbGQgd2hhdCB0aGUgdXNlciB0eXBlZCBvciBvcGVuZWQsIHNvIHRoZXkgYXJlIGxlZnQgYWxvbmUuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmcpIHtcbiAgICAgIHRoaXMuc3RhbGUgPSB0cnVlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRyYXdIZWFkZXIoKTtcbiAgICB0aGlzLnRhYnM/LnNldEJhZGdlKCdpdGVtcycsIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKTtcbiAgICAvLyBSaWdodCBhZnRlciBvcGVuaW5nIHRoZXJlIGlzIG5vIHBhZ2UgeWV0LlxuICAgIGNvbnN0IGtlZXBzID0gdGhpcy5wYWdlID09PSAnaW5wdXRzJyB8fCB0aGlzLnBhZ2UgPT09ICdkaWFsb2dzJztcbiAgICBpZiAoIWtlZXBzIHx8ICF0aGlzLnRhYnM/LmVsLm5leHRFbGVtZW50U2libGluZykgdGhpcy5kcmF3UGFnZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBob2xkKGRyYWdnaW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZyA9IGRyYWdnaW5nO1xuICAgIGlmIChkcmFnZ2luZyB8fCAhdGhpcy5zdGFsZSkgcmV0dXJuO1xuICAgIHRoaXMuc3RhbGUgPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmhlYWRlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5oZWFkZXIgPSB1aS5wYW5lSGVhZGVyKHRoaXMuY29udGVudEVsLCBbXG4gICAgICB7IGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgaXRlbScsIGlkOiAnYWRkJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnBsdWdpbi5hZGRJdGVtKCkgfSxcbiAgICAgIC8vIE9uZSBsaW5lIG9yIHR3byBwZXIgcm93LiBUaGUgaGVhZGVyIGlzIHJlYnVpbHQgb24gYSBjaGFuZ2UsIHNvIHRoZSBpY29uIGZvbGxvd3MuXG4gICAgICB1aS5kZW5zaXR5QWN0aW9uKHRoaXMucGx1Z2luLmRhdGEuZGVuc2l0eSwgKGRlbnNpdHkpID0+IHtcbiAgICAgICAgdGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5ID0gZGVuc2l0eTtcbiAgICAgICAgdm9pZCB0aGlzLnBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICB0aGlzLmxlYXZlUGFnZSgpO1xuICAgIHRoaXMubGVhdmVQYWdlID0gKCkgPT4ge307XG4gICAgd2hpbGUgKHRoaXMudGFicz8uZWwubmV4dFNpYmxpbmcpIHRoaXMudGFicy5lbC5uZXh0U2libGluZy5yZW1vdmUoKTtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHVpLnBhbmVDb250ZXh0KGVsKS5jb21wYWN0O1xuICAgIC8vIEEgYm9hcmQgZmlsbHMgaXRzIHBhbmU6IHRoZSBjbGFzcyBnb2VzIG9uIHRoZSBib2FyZCdzIGNvbnRhaW5lciwgYW5kIHRoZSBib2FyZCBpcyBkcmF3biBzdHJhaWdodCBpbnRvIGl0LlxuICAgIGVsLnRvZ2dsZUNsYXNzKCdoZWwtYm9hcmQtcGFnZScsIHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCk7XG4gICAgaWYgKHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCkgcmV0dXJuIGRyYXdCb2FyZChlbCwgdGhpcy5wbHVnaW4sIChkcmFnZ2luZykgPT4gdGhpcy5ob2xkKGRyYWdnaW5nKSk7XG4gICAgY29uc3QgcGFnZSA9IGVsLmNyZWF0ZURpdigpO1xuICAgIC8vIFRoZSBwYWdlJ3MgcGFkZGluZyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gaXRzIGNhcmRzIGFuZCBzdGF0ZXMuXG4gICAgcGFnZS5hZGRDbGFzcygnaGVsLXBhZ2UnKTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSBkcmF3Qm9hcmRMaXN0KHBhZ2UsIHRoaXMucGx1Z2luKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpdGVtcycpIGRyYXdJdGVtcyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5maWx0ZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2lucHV0cycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0lucHV0cyhwYWdlLCB0aGlzLmFwcCk7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc3RhdHVzJykgZHJhd1N0YXR1cyhwYWdlKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdjYXJkcycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0NhcmRzKHBhZ2UpO1xuICAgIGVsc2UgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3RGlhbG9ncyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5jb250YWluZXJFbCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbXMgYXMgYSBib2FyZDogZHJhZyBhIGNhcmQgYmV0d2VlbiBsYW5lcywgb3IgdXNlIGl0cyBtZW51IChkcmFnZ2luZyBoYXMgbm8ga2V5Ym9hcmQgZXF1aXZhbGVudCkuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFRoZSBib2FyZCB3aGVyZSBpdCBkb2VzIG5vdCBmaXQgKGEgc2lkZSBwYW5lbCwgYSBuYXJyb3cgcGFuZSk6IG9uZSBsaW5lIHBlciBpdGVtLCBncm91cGVkIGJ5IGxhbmUuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkTGlzdChlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKTogdm9pZCB7XG4gIHVpLmJ1dHRvbih1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnQm9hcmQnIH0pLCB7IHRleHQ6ICdBZGQgaXRlbScsIGljb246ICdwbHVzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogaXRlbS5uYW1lLCBtZXRhOiBpdGVtLmtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSwgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSB9KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIGBob2xkYCBzdG9wcyByZWRyYXdzIHdoaWxlIGEgY2FyZCBpcyBkcmFnZ2VkOiBhIHJlZHJhdyB3b3VsZCB0YWtlIHRoZSBjYXJkIGF3YXkuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvbGQ6IChkcmFnZ2luZzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBib2FyZCA9IHVpLmJvYXJkKGVsLCB7XG4gICAgbGFiZWw6ICdJdGVtcycsXG4gICAgb25EcmFnU3RhcnQ6ICgpID0+IGhvbGQodHJ1ZSksXG4gICAgb25EcmFnRW5kOiAoKSA9PiBob2xkKGZhbHNlKSxcbiAgICBvbkRyb3A6IChpZCwgbGFuZSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IHN0YXR1cyA9IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGxhbmUpO1xuICAgICAgaWYgKHN0YXR1cykgdm9pZCBwbHVnaW4ubW92ZShpZCwgc3RhdHVzLmlkLCBpbmRleCk7XG4gICAgfSxcbiAgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGxhbmUgPSBib2FyZC5sYW5lKHsgaWQ6IHN0YXR1cy5pZCwgbGFiZWw6IHN0YXR1cy50ZXh0LCB0aXRsZTogc3RhdHVzLnRleHQsIG9uVGl0bGVDbGljazogKCkgPT4gdWkubm90aWNlKGAke2l0ZW1zLmxlbmd0aH0gaW4gJHtzdGF0dXMudGV4dH1gKSB9KTtcbiAgICB1aS5iYWRnZShsYW5lLmhlYWQsIFN0cmluZyhpdGVtcy5sZW5ndGgpLCBzdGF0dXMudG9uZSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUobGFuZS5saXN0LCAnTm8gaXRlbXMnLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgY2FyZCA9IGxhbmUuY2FyZCh7XG4gICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICBsYWJlbDogaXRlbS5uYW1lLFxuICAgICAgICBvbk9wZW46ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgY2hlY2s6IHsgY2hlY2tlZDogc3RhdHVzLmlkID09PSAnZG9uZScsIGxhYmVsOiBgRG9uZTogJHtpdGVtLm5hbWV9YCwgb25Ub2dnbGU6IChkb25lKSA9PiB2b2lkIHBsdWdpbi5tb3ZlKGl0ZW0uaWQsIGRvbmUgPyAnZG9uZScgOiAndG9kbycsIDApIH0sXG4gICAgICB9KTtcbiAgICAgIGNhcmQuY29udGVudC5zZXRUZXh0KGl0ZW0ubmFtZSk7XG4gICAgICB1aS5tb3JlQnV0dG9uKGNhcmQuYWN0aW9ucywgKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSk7XG4gICAgICB1aS5iYWRnZShjYXJkLm1ldGEsIGl0ZW0ua2luZCk7XG4gICAgICBpZiAoaXRlbS5waW5uZWQpIHVpLmNoaXAoY2FyZC5tZXRhLCAnUGlubmVkJywgeyB0b25lOiAnYWNjZW50JyB9KTtcbiAgICB9XG4gICAgaWYgKHN0YXR1cy5pZCA9PT0gJ3RvZG8nKSB1aS5idXR0b24obGFuZS5mb290ZXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAnbGluaycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgZ3JvdXAgY29udGVudDogY2FyZHMsIGRpc2Nsb3N1cmUgY2FyZHMsIGtleS12YWx1ZSBsaXN0cywgY29kZSBibG9ja3MsIGNoYW5nZWQgbGluZXMsIGNvbW1lbnQgdGhyZWFkcywgYW5kIHRoZSBwYXJ0cyBmb3Jcbi8vIGNvbGxlY3Rpb25zIHdpdGggYXJ0d29yayBhbmQgZmlndXJlcyAobWVkaWEgY2FyZHMsIHJhdGluZ3MsIHN0YXQgdGlsZXMsIGhlYWRpbmdzLCBhIG1vbnRoIGdyaWQpLCBhbmQgdGhlIHBhcnRzIHRoYXRcbi8vIGNoYW5nZSB0aGUgbGF5b3V0IGFzIHRoZSBwYW5lbCBpcyByZXNpemVkLlxuaW1wb3J0IHsgdWksIHR5cGUgRHJhd2VySGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlOiB0aGUgbGF5b3V0cyB3YXRjaGluZyBpdHMgd2lkdGguICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NhcmRzKGVsOiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBjYXJkID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCcpLCB7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gIHVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XG4gIHVpLmJ1dHRvbihjYXJkLmZvb3RlciwgeyB0ZXh0OiAnT3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdPcGVuZWQgUmVhZGluZyBsaXN0JykgfSk7XG5cbiAgY29uc3Qgd2FybmluZyA9IHVpLmNhcmQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBuZWVkcyBhdHRlbnRpb24nKSwgeyB0aXRsZTogJ1doaWNoIGZvbGRlcj8nLCBpY29uOiAnY2lyY2xlLWhlbHAnLCB0b25lOiAnd2FybmluZycsIGF0dGVudGlvbjogdHJ1ZSB9KTtcbiAgdWkuY2hvaWNlTGlzdCh3YXJuaW5nLmJvZHksIHtcbiAgICBsYWJlbDogJ0ZvbGRlcicsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlcycsIHRleHQ6ICdOb3RlcycsIGtleTogJzEnIH0sIHsgdmFsdWU6ICdhcmNoaXZlJywgdGV4dDogJ0FyY2hpdmUnLCBrZXk6ICcyJyB9XSxcbiAgICBvbkNoYW5nZTogKHYpID0+IHZvaWQgdWkubm90aWNlKGBQaWNrZWQgJHt2fWApLFxuICB9KTtcblxuICAvLyBXaXRob3V0IGBvblRvZ2dsZWAgYSBkaXNjbG9zdXJlIGNhcmQgb3BlbnMgYW5kIGNsb3NlcyBpdHNlbGYuXG4gIGNvbnN0IG1vcmUgPSB1aS5kaXNjbG9zdXJlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEaXNjbG9zdXJlJyksIHsgdGl0bGU6ICdBYm91dCB0aGlzIGxpc3QnLCBzdW1tYXJ5OiAnTm90ZXMgYW5kIGxpbmtzJywgb3BlbjogdHJ1ZSB9KTtcbiAgdWkuYmFkZ2UobW9yZS5sZWFkLCAnMScsICdhY2NlbnQnKTtcbiAgdWkua2V5VmFsdWUobW9yZS5ib2R5LCBbXG4gICAgeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9LFxuICAgIHsga2V5OiAnS2luZHMnLCB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSwgaXNOZXc6IChrKSA9PiBrID09PSAnbGluaycgfSxcbiAgICB7IGtleTogJ1NlY3JldHMnLCB2YWx1ZTogW10sIGVtcHR5OiAnTm9uZScgfSxcbiAgXSk7XG5cbiAgLy8gQSB0YWJsZSBvZiBjb250ZW50czogYSBwYW5lbCB0aGF0IGZvbGRzIGZyb20gaXRzIGhlYWQgYmVzaWRlIGEgd2lkZSBwYWdlLCB0aWNrcyBiZXNpZGUgYSBuYXJyb3cgb25lLlxuICBjb25zdCBjb250ZW50cyA9IHVpLnRvYyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnVGFibGUgb2YgY29udGVudHMnKSwge1xuICAgIGl0ZW1zOiBbeyBpZDogJ2NhcmQnLCB0ZXh0OiAnQ2FyZCcgfSwgeyBpZDogJ2Rpc2Nsb3N1cmUnLCB0ZXh0OiAnRGlzY2xvc3VyZScsIGxldmVsOiAyIH0sIHsgaWQ6ICdjb2RlJywgdGV4dDogJ0NvZGUgYmxvY2snIH1dLFxuICAgIGFjdGl2ZTogJ2NhcmQnLFxuICAgIG9uU2VsZWN0OiAoaWQpID0+IGNvbnRlbnRzLnNldEFjdGl2ZShpZCksXG4gIH0pO1xuXG4gIGRyYXdQZWVrKGVsKTtcblxuICB1aS5jb2RlQmxvY2sodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvZGUgYmxvY2snKSwgXCJjb25zdCBjYXJkID0gdWkuY2FyZChlbCwgeyB0aXRsZTogJ1JlYWRpbmcgbGlzdCcsIGljb246ICdmaWxlLXRleHQnIH0pO1xcbnVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XCIsIHsgbGFiZWw6ICdDYXJkIGNvZGUnIH0pO1xuXG4gIHVpLmRpZmYodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NoYW5nZWQgbGluZXMnKSwgW1xuICAgIHsga2luZDogJ2dhcCcsIGNvdW50OiA0IH0sXG4gICAgeyBraW5kOiAnc2FtZScsIHRleHQ6ICcjIyBSZWFkaW5nIGxpc3QnIH0sXG4gICAgeyBraW5kOiAncmVtb3ZlZCcsIHRleHQ6ICdUd28gbm90ZXMgdG8gcmVhZC4nIH0sXG4gICAgeyBraW5kOiAnYWRkZWQnLCB0ZXh0OiAnVGhyZWUgbm90ZXMgdG8gcmVhZC4nIH0sXG4gIF0sIHtcbiAgICBsYWJlbDogJ0NoYW5nZXMgdG8gdGhlIHJlYWRpbmcgbGlzdCcsXG4gICAgbGluZUFjdGlvbjogeyBpY29uOiAnY29weScsIGxhYmVsOiAnQ29weSB0aGlzIGxpbmUnLCBvbkNsaWNrOiAoYXQpID0+IHZvaWQgbmF2aWdhdG9yLmNsaXBib2FyZC53cml0ZVRleHQoYXQubGluZS50ZXh0KSB9LFxuICAgIG9uTGluZTogKGF0KSA9PiB7IGlmIChhdC5saW5lLmtpbmQgPT09ICdhZGRlZCcpIHVpLnRocmVhZFRleHQoYXQudW5kZXIoKSwgJ0EgcGxhY2UgdW5kZXIgYSBsaW5lLCBmb3IgYSByZW1hcmsuJyk7IH0sXG4gIH0pO1xuXG4gIGNvbnN0IGhlYWRpbmcgPSB1aS5zZWN0aW9uSGVhZGluZyhlbCwgeyB0aXRsZTogJ0NvbGxlY3Rpb24nLCBleHRyYTogJzMgaXRlbXMnLCBsZXZlbDogMyB9KTtcbiAgdWkuYnV0dG9uKGhlYWRpbmcuYWN0aW9ucywgeyB0ZXh0OiAnUmVmcmVzaCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdVcCB0byBkYXRlJykgfSk7XG4gIHVpLnN0YXRUaWxlcyhlbCwgW3sgdmFsdWU6ICczJywgbGFiZWw6ICdJdGVtcycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCczIGl0ZW1zJykgfSwgeyB2YWx1ZTogJzEnLCBsYWJlbDogJ1VucmVhZCcgfV0pO1xuICBjb25zdCBncmlkID0gdWkubWVkaWFHcmlkKGVsLCB7IG1pbldpZHRoOiAxMjAgfSk7XG4gIGZvciAoY29uc3QgdGl0bGUgb2YgWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXSkge1xuICAgIGNvbnN0IGl0ZW0gPSB1aS5tZWRpYUNhcmQoZ3JpZCwgeyBhcnQ6IHsgdGl0bGUgfSwgdGl0bGUgfSk7XG4gICAgdWkucmF0aW5nKGl0ZW0uYm9keSwgeyB2YWx1ZTogNCB9KTtcbiAgICB1aS5maWd1cmVzKGl0ZW0uYm9keSwgW3sgdGV4dDogJzEyJywgbGFiZWw6ICdOb3RlcycsIGljb246ICdmaWxlLXRleHQnIH1dKTtcbiAgICB1aS5idXR0b24oaXRlbS5mb290ZXIsIHsgdGV4dDogJ09wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7dGl0bGV9YCkgfSk7XG4gIH1cbiAgdWkuYXJ0d29yayh1aS5tZWRpYUdyaWQoZWwsIHsgbGF5b3V0OiAnc3RyaXAnLCBtaW5XaWR0aDogODAgfSksIHsgdGl0bGU6ICdObyBjb3ZlcicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdObyBjb3ZlciB5ZXQnKSB9KTtcbiAgdWkubW9udGhHcmlkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb250aCcpLCB7IG1vbnRoOiBuZXcgRGF0ZSgpLCBldmVudHM6IChkYXkpID0+IChkYXkuZW5kc1dpdGgoJy0xNScpID8gW3sgdGl0bGU6ICdSZXZpZXcnLCBsZWFkOiAnOTowMCcgfV0gOiBbXSkgfSk7XG4gIC8vIE9uZSBudW1iZXIgYSBkYXksIHdpdGggYSBkYXkgcGlja2VkOiBhIGNvdW50IHRvIGNsaWNrIHRocm91Z2ggdG8gYSBsaXN0LlxuICBjb25zdCBjb3VudGVkID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01vbnRoIG9mIGNvdW50cycpO1xuICB1aS5tb250aEdyaWQoY291bnRlZCwgeyBtb250aDogbmV3IERhdGUoKSwgb25lTGluZTogdHJ1ZSwgbWF4OiAxLCBwaWNrZWQ6IGAke25ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCA3KX0tMTZgLCBldmVudHM6IChkYXkpID0+ICgvLSgwMnwwOXwxNikkLy50ZXN0KGRheSkgPyBbeyB0aXRsZTogJzQnLCB0b29sdGlwOiAnNCBmaW5pc2hlZCcgfV0gOiBbXSkgfSk7XG5cbiAgY29uc3QgdGFsayA9IHVpLnRocmVhZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnVGhyZWFkJykpO1xuICB0YWxrLmV2ZW50KCdOb3YgMjYsIDk6MDAgQU0gXHUwMEI3IEl0ZW0gYWRkZWQnKTtcbiAgY29uc3QgYXNrZWQgPSB0YWxrLmVudHJ5KCk7XG4gIHVpLnRocmVhZFRleHQodWkuY2FyZChhc2tlZC5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ0FkYScsIGljb246ICd1c2VyJyB9KS5ib2R5LCAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jyk7XG4gIGNvbnN0IGFuc3dlciA9IGFza2VkLnJlcGxpZXMoKS5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYW5zd2VyLmVsLCB7IGNvbXBhY3Q6IHRydWUsIHRpdGxlOiAnWW91JywgaWNvbjogJ3VzZXInLCB0b25lOiAnYWNjZW50JyB9KS5ib2R5LCAnTm90IHlldC5cXG5BZnRlciB0aGUgcmV2aWV3LicpO1xuXG4gIGNvbnN0IGNoYXQgPSB1aS5jaGF0KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGF0JykpO1xuICBjaGF0LnN5c3RlbSgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IHF1ZXN0aW9uID0gY2hhdC5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInLCBtZXRhOiAnOTowMiBBTScgfSk7XG4gIHVpLnRocmVhZFRleHQocXVlc3Rpb24uYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICB1aS50aHJlYWRUZXh0KGNoYXQubWVzc2FnZSh7IHNpZGU6ICdlbmQnLCBtZXRhOiAnOTowNSBBTScgfSkuYm9keSwgJ05vdCB5ZXQuJyk7XG5cbiAgLy8gQW4gYWRkcmVzcyBiYXI6IGEgbG9jYXRpb24gYXQgcmVzdCwgYSBib3ggd2l0aCBncm91cGVkIHJlc3VsdHMgb25jZSBjbGlja2VkLlxuICBjb25zdCBzaGVsZk5hbWVzID0gWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXTtcbiAgY29uc3QgYmFyID0gdWkub21uaWJveCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQWRkcmVzcyBiYXInKSwge1xuICAgIGljb246ICdmaWxlLXRleHQnLFxuICAgIG9uUXVlcnk6IChxKSA9PiBiYXIuc2V0UmVzdWx0cyhbeyB0aXRsZTogJ1NoZWx2ZXMnLCByb3dzOiBzaGVsZk5hbWVzLmZpbHRlcigobikgPT4gbi50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEudG9Mb3dlckNhc2UoKSkpLm1hcCgodGl0bGUpID0+ICh7IHRpdGxlLCBpY29uOiAnZmlsZS10ZXh0JyB9KSkgfV0pLFxuICAgIG9uQ2hvb3NlOiAocm93KSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7cm93LnRpdGxlfWApLFxuICB9KTtcbiAgYmFyLmxvY2F0aW9uRWwuc2V0VGV4dCgnUmVhZGluZyBsaXN0Jyk7XG5cbiAgLy8gUm93cyBpbiBhIG5hcnJvdyBwYW5lLCBhIHRhYmxlIHdoZXJlIHRoZXJlIGlzIHJvb206IGRyYXduIGFnYWluIGFzIHRoZSBwYW5lbCBpcyByZXNpemVkIGFjcm9zcyBhIHdpZHRoLlxuICBjb25zdCBzaGVsdmVzID0gW3sgbmFtZTogJ1JlYWRpbmcgbGlzdCcsIG5vdGVzOiAnMTInIH0sIHsgbmFtZTogJ0lkZWFzJywgbm90ZXM6ICc0JyB9XTtcbiAgY29uc3QgbGF5b3V0ID0gdWkucmVzcG9uc2l2ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUmVzcG9uc2l2ZSBsYXlvdXQnKSwge1xuICAgIHJlbmRlcjogKGFyZWEsIGZvcm1hdCkgPT4ge1xuICAgICAgaWYgKGZvcm1hdCA9PT0gJ25hcnJvdycpIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KGFyZWEsIHsgdGl0bGU6IHMubmFtZSwgbWV0YTogcy5ub3RlcyB9KTtcbiAgICAgIGVsc2UgdWkudGFibGUoYXJlYSwgeyBjb2x1bW5zOiBbeyBrZXk6ICduYW1lJywgdGl0bGU6ICdTaGVsZicsIGNlbGw6IChzKSA9PiBzLm5hbWUgfSwgeyBrZXk6ICdub3RlcycsIHRpdGxlOiAnTm90ZXMnLCBjZWxsOiAocykgPT4gcy5ub3RlcyB9XSwgcm93czogc2hlbHZlcyB9KTtcbiAgICB9LFxuICB9KTtcbiAgLy8gQ2FyZHMgc2lkZSBieSBzaWRlIHRoYXQgcmUtd3JhcCBieSB0aGVtc2VsdmVzLlxuICBjb25zdCB3cmFwcGluZyA9IHVpLmNvbHVtbkdyaWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvbHVtbiBncmlkJyksIHsgbWluOiAyMDAgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5jYXJkKHdyYXBwaW5nLCB7IHRpdGxlOiBzLm5hbWUsIGNvbXBhY3Q6IHRydWUgfSk7XG4gIC8vIEEgbGlzdCBhbmQgdGhlIHNoZWxmIGl0IG9wZW5zOiBzaWRlIGJ5IHNpZGUsIG9yIG9uZSBhdCBhIHRpbWUgd2l0aCBCYWNrIHdoZW4gdGhlIHBhbmUgaXMgbmFycm93LlxuICBjb25zdCBtZCA9IHVpLm1hc3RlckRldGFpbCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTGlzdCBhbmQgaXRlbScpLCB7IG9uQmFjazogKCkgPT4gbWQuc2V0T3BlbihmYWxzZSkgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KG1kLm1hc3RlciwgeyB0aXRsZTogcy5uYW1lLCBvbkNsaWNrOiAoKSA9PiB7IG1kLmRldGFpbC5zZXRUZXh0KHMubmFtZSk7IG1kLnNldE9wZW4odHJ1ZSk7IH0gfSk7XG4gIC8vIE9uZSB0aGluZyBmcm9tIHRoZSBwYWdlLCBhdCBpdHMgcmlnaHQgZWRnZS4gQSBwbHVnaW4gcGFzc2VzIGl0cyB2aWV3IGFzIGBwYWdlYCwgYW5kIGNsb3NlcyBpdCB3aGVuIHRoZSBwYWdlIGdvZXMuXG4gIGxldCBkcmF3ZXI6IERyYXdlckhhbmRsZSB8IG51bGwgPSBudWxsO1xuICBjb25zdCBjbG9zZURyYXdlciA9ICgpID0+IHtcbiAgICBkcmF3ZXI/LmRlc3Ryb3koKTtcbiAgICBkcmF3ZXIgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcGVuZXIgPSB1aS5idXR0b24odWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0RyYXdlcicpLCB7XG4gICAgdGV4dDogJ0Fib3V0IHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IGNsb3NlID0gKCkgPT4ge1xuICAgICAgICBjbG9zZURyYXdlcigpO1xuICAgICAgICBvcGVuZXIuZWwuZm9jdXMoKTtcbiAgICAgIH07XG4gICAgICBkcmF3ZXIgPSB1aS5kcmF3ZXIoeyBsYWJlbDogJ1JlYWRpbmcgbGlzdCcsIHBhZ2U6IGVsLnBhcmVudEVsZW1lbnQhLCBvbkNsb3NlOiBjbG9zZSB9KTtcbiAgICAgIGRyYXdlci5oZWFkLmNyZWF0ZURpdih7IHRleHQ6ICdSZWFkaW5nIGxpc3QnIH0pO1xuICAgICAgdWkuYnV0dG9uKGRyYXdlci5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Nsb3NlJywgb25DbGljazogY2xvc2UgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShkcmF3ZXIuYm9keSwgW3sga2V5OiAnRm9sZGVyJywgdmFsdWU6ICdOb3Rlcy9MaXN0cycgfV0pO1xuICAgIH0sXG4gIH0pO1xuICAvLyBUaGUgc2FtZSB3YXRjaCBvbiBhbiBlbGVtZW50IG9mIHlvdXIgb3duLCB0byBjaGFuZ2Ugc29tZXRoaW5nIHdpdGhvdXQgcmVkcmF3aW5nIGl0LlxuICBjb25zdCBzdGF0dXMgPSB1aS5zdGF0dXNUZXh0KGVsLCBgRm9ybWF0OiAke2xheW91dC5mb3JtYXR9YCk7XG4gIGNvbnN0IHdhdGNoID0gdWkud2F0Y2hGb3JtYXQobGF5b3V0LmVsLCAoZm9ybWF0KSA9PiBzdGF0dXMuc2V0VGV4dChgRm9ybWF0OiAke2Zvcm1hdH1gKSk7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgbGF5b3V0LnN0b3AoKTtcbiAgICBtZC5zdG9wKCk7XG4gICAgY2xvc2VEcmF3ZXIoKTtcbiAgICB3YXRjaC5zdG9wKCk7XG4gIH07XG59XG5cbi8qKiBBIGNhcmQgdGhhdCBsaXN0cyB0d28gb2YgaXRzIGZpdmUgbm90ZXM6IGEgcmVzdCBvZiB0aGUgcG9pbnRlciwgb3IgaXRzIGxhc3QgbGluZSwgZ3Jvd3MgaXQgdG8gYWxsIG9mIHRoZW0uICovXG5mdW5jdGlvbiBkcmF3UGVlayhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgLy8gQSBwYXJ0IG5ld2VyIHRoYW4gdGhlIGFwcCBpdCBydW5zIGluIGlzIG5vdCB0aGVyZTogbGVhdmUgaXRzIHNlY3Rpb24gb3V0IHJhdGhlciB0aGFuIGJyZWFrIHRoZSBwYWdlLlxuICBpZiAoIXVpLnBlZWspIHJldHVybjtcbiAgY29uc3Qgbm90ZXMgPSBbJ1JlYWRpbmcgbGlzdCcsICdJZGVhcycsICdQYWNraW5nIGZvciB0aGUgdHJpcCcsICdRdWVzdGlvbnMgZm9yIEFkYScsICdSZWNpcGVzIHRvIHRyeSddO1xuICBjb25zdCBkcmF3ID0gKHBhcmVudDogSFRNTEVsZW1lbnQsIGNvdW50OiBudW1iZXIpID0+IHtcbiAgICBjb25zdCBjYXJkID0gdWkuY2FyZChwYXJlbnQsIHsgdGl0bGU6ICdQaW5uZWQgbm90ZXMnLCBjb21wYWN0OiB0cnVlIH0pO1xuICAgIGZvciAoY29uc3QgdGl0bGUgb2Ygbm90ZXMuc2xpY2UoMCwgY291bnQpKSB1aS5saXN0Um93KGNhcmQuYm9keSwgeyB0aXRsZSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gICAgcmV0dXJuIGNhcmQ7XG4gIH07XG4gIGNvbnN0IGNhcmQgPSBkcmF3KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYXJkIHRoYXQgZ3Jvd3MnKSwgMik7XG4gIGNvbnN0IG1vcmUgPSB1aS5idXR0b24oY2FyZC5ib2R5LCB7IHRleHQ6IGArJHtub3Rlcy5sZW5ndGggLSAyfSBtb3JlYCwgdmFyaWFudDogJ2xpbmsnIH0pO1xuICB1aS5wZWVrKGNhcmQuZWwsIHsgbGFiZWw6ICdBbGwgcGlubmVkIG5vdGVzJywgZHJhdzogKHBhcmVudCkgPT4gdm9pZCBkcmF3KHBhcmVudCwgbm90ZXMubGVuZ3RoKSwgdHJpZ2dlcnM6IFttb3JlLmVsXSB9KTtcbn1cbiIsICIvLyBFdmVyeXRoaW5nIHRoYXQgb3BlbnMgb3ZlciB0aGUgcGFnZTogbW9kYWxzLCBwb3BvdmVycywgbWVudXMgYW5kIG5vdGljZXMsIGFuZCB0aGUgc3RhbmRhcmQgYWN0aW9ucy5cbmltcG9ydCB7IHVpLCB0eXBlIEFjdGlvbklkLCB0eXBlIE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IGRyYXdGbG9hdGluZyB9IGZyb20gJy4vZmxvYXRpbmcnO1xuXG4vKiogYGhvc3RgIGlzIHdoYXQgdGhlIGZsb2F0aW5nIGJ1dHRvbiBzaXRzIG92ZXIuIFJldHVybnMgd2hhdCByZW1vdmVzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdEaWFsb2dzKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHsgYXBwIH0gPSBwbHVnaW47XG5cbiAgY29uc3QgbW9kYWxzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9kYWxzJyksIHsgbGFiZWw6ICdNb2RhbHMnIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0NvbmZpcm0nLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuY29uZmlybShhcHAsIHsgdGl0bGU6ICdEaXNjYXJkIGNoYW5nZXMnLCBtZXNzYWdlOiAnRGlzY2FyZCB0aGUgY2hhbmdlcyB0byB0aGlzIGl0ZW0/JywgYWN0aW9uOiAnRGlzY2FyZCcsIGRhbmdlcjogdHJ1ZSB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHsgdGV4dDogJ1Byb21wdCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkucHJvbXB0KGFwcCwgeyB0aXRsZTogJ1JlbmFtZSBpdGVtJywgbGFiZWw6ICdOYW1lJywgdmFsdWU6ICdSZWFkaW5nIGxpc3QnLCBhY3Rpb246ICdSZW5hbWUnIH0pIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0Nob29zZScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5jaG9vc2UoYXBwLCB7XG4gICAgICB0aXRsZTogJ1BpY2sgYSB0ZW1wbGF0ZScsXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2JsYW5rJywgdGV4dDogJ0JsYW5rJywgZGV0YWlsOiAnQW4gZW1wdHkgbm90ZScsIGljb246ICdmaWxlJyB9LCB7IHZhbHVlOiAnZGFpbHknLCB0ZXh0OiAnRGFpbHkgbm90ZScsIGRldGFpbDogJ0hlYWRpbmdzIGZvciB0aGUgZGF5JywgaWNvbjogJ2NhbGVuZGFyJyB9XSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRm9ybScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5mb3JtKGFwcCwge1xuICAgICAgdGl0bGU6ICdJbXBvcnQgaXRlbXMnLCBhY3Rpb246ICdJbXBvcnQnLCBtZXNzYWdlOiAnQ29waWVzIHRoZSBpdGVtcyBmcm9tIGEgZm9sZGVyIGludG8gdGhpcyBsaXN0LicsXG4gICAgICBmaWVsZHM6IFtcbiAgICAgICAgeyBpZDogJ3BhdGgnLCBraW5kOiAndGV4dCcsIGxhYmVsOiAnRm9sZGVyJywgcGxhY2Vob2xkZXI6ICdOb3Rlcy9MaXN0cycgfSxcbiAgICAgICAgeyBpZDogJ2tpbmQnLCBraW5kOiAnc2VsZWN0JywgbGFiZWw6ICdLaW5kJywgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlJywgbGFiZWw6ICdOb3RlJyB9LCB7IHZhbHVlOiAnbGluaycsIGxhYmVsOiAnTGluaycgfV0gfSxcbiAgICAgICAgeyBpZDogJ3doZW4nLCBraW5kOiAnY2hvaWNlJywgbGFiZWw6ICdXaGVuJywgdmFsdWU6ICdub3cnLCBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdycsIGxhYmVsOiAnTm93JyB9LCB7IHZhbHVlOiAnbGF0ZXInLCBsYWJlbDogJ1RvbmlnaHQnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwYXJ0cycsIGtpbmQ6ICdtdWx0aScsIGxhYmVsOiAnSW5jbHVkZScsIHZhbHVlOiBbJ3RhZ3MnXSwgb3B0aW9uczogW3sgdmFsdWU6ICd0YWdzJywgbGFiZWw6ICdUYWdzJyB9LCB7IHZhbHVlOiAnbGlua3MnLCBsYWJlbDogJ0xpbmtzJyB9XSB9LFxuICAgICAgICB7IGlkOiAnb3BlbicsIGtpbmQ6ICdjaGVja2JveCcsIGxhYmVsOiAnT3BlbiB3aGVuIGRvbmUnLCB2YWx1ZTogdHJ1ZSB9LFxuICAgICAgXSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRGlhbG9nJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmRpYWxvZyhhcHAsIHtcbiAgICAgIHRpdGxlOiAnRXhwb3J0IGl0ZW1zJywgaWNvbjogJ2Rvd25sb2FkJyxcbiAgICAgIHJlbmRlcjogKGJvZHkpID0+IHZvaWQgdWkua2V5VmFsdWUoYm9keSwgW3sga2V5OiAnSXRlbXMnLCB2YWx1ZTogU3RyaW5nKHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCkgfSwgeyBrZXk6ICdGb3JtYXQnLCB2YWx1ZTogJ01hcmtkb3duJyB9XSksXG4gICAgICBhY3Rpb25zOiBbeyB0ZXh0OiAnRXhwb3J0JywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoY3R4KSA9PiBjdHguY2xvc2UoJ2V4cG9ydGVkJykgfV0sXG4gICAgfSksXG4gIH0pO1xuXG4gIGNvbnN0IGl0ZW1zID0gKCk6IE1lbnVJdGVtU3BlY1tdID0+IFtcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZW5hbWUnKSB9LFxuICAgIHsgdGl0bGU6ICdQaW5uZWQnLCBjaGVja2VkOiB0cnVlLCBvbkNsaWNrOiAoKSA9PiB7fSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIHsgdGl0bGU6ICdEZWxldGUnLCBpY29uOiAndHJhc2gtMicsIGRhbmdlcjogdHJ1ZSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0RlbGV0ZScpIH0sXG4gIF07XG4gIGNvbnN0IGZsb2F0aW5nID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUG9wb3ZlcnMgYW5kIG1lbnVzJyksIHsgbGFiZWw6ICdQb3BvdmVycyBhbmQgbWVudXMnIH0pO1xuICBjb25zdCBhbmNob3IgPSB1aS5idXR0b24oZmxvYXRpbmcsIHtcbiAgICB0ZXh0OiAnUG9wb3ZlcicsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgcG9wID0gdWkucG9wb3ZlcihhbmNob3IuZWwsIHsgdGl0bGU6ICdRdWljayBub3RlJywgaWNvbjogJ21lc3NhZ2UtY2lyY2xlJywgcXVvdGU6ICdUaGUgdGV4dCBpdCBpcyBhYm91dC4nIH0pO1xuICAgICAgdWkudGV4dElucHV0KHBvcC5ib2R5LCB7IHBsYWNlaG9sZGVyOiAnQWRkIGEgbm90ZScsIGxhYmVsOiAnTm90ZScgfSk7XG4gICAgICB1aS5idXR0b24ocG9wLmZvb3RlciwgeyB0ZXh0OiAnU2F2ZScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gcG9wLmNsb3NlKCkgfSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIFVuZGVyIHRoZSBidXR0b24sIG5vdCBhdCB0aGUgcG9pbnRlcjogYSBidXR0b24gcHJlc3NlZCBmcm9tIHRoZSBrZXlib2FyZCBoYXMgbm8gcG9pbnRlciBwb3NpdGlvbi5cbiAgY29uc3Qgb3BlbmVyID0gdWkuYnV0dG9uKGZsb2F0aW5nLCB7XG4gICAgdGV4dDogJ01lbnUnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IHsgbGVmdCwgYm90dG9tIH0gPSBvcGVuZXIuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICB1aS5tZW51KGl0ZW1zKCksIHsgeDogbGVmdCwgeTogYm90dG9tIH0sIHsgZG9jOiBvcGVuZXIuZWwub3duZXJEb2N1bWVudCB9KTtcbiAgICB9LFxuICB9KTtcbiAgdWkubWVudUJ1dHRvbihmbG9hdGluZywgeyB0ZXh0OiAnQWRkIHRvXHUyMDI2JywgaXRlbXMgfSk7XG4gIHVpLm1vcmVCdXR0b24oZmxvYXRpbmcsIGl0ZW1zKTtcbiAgdWkuc3BsaXRCdXR0b24oZmxvYXRpbmcsIHsgdGV4dDogJ1NoYXJlJywgbGFiZWw6ICdNb3JlIHdheXMgdG8gc2hhcmUnLCBpdGVtczogaXRlbXMoKSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1NoYXJlZCcpIH0pO1xuXG4gIGNvbnN0IG5vdGljZXMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdOb3RpY2VzJyksIHsgbGFiZWw6ICdOb3RpY2VzJyB9KTtcbiAgZm9yIChjb25zdCBraW5kIG9mIFsnaW5mbycsICdzdWNjZXNzJywgJ2Vycm9yJ10gYXMgY29uc3QpIHtcbiAgICB1aS5idXR0b24obm90aWNlcywgeyB0ZXh0OiBraW5kLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgVGhpcyBpcyBhICR7a2luZH0gbm90aWNlLmAsIHsga2luZCB9KSB9KTtcbiAgfVxuICB1aS5idXR0b24obm90aWNlcywge1xuICAgIHRleHQ6ICdXaXRoIGFuIGFjdGlvbicsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJzIgaXRlbXMgbmVlZCByZXZpZXcuJywgeyBhY3Rpb246IHsgdGV4dDogJ1JldmlldycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZXZpZXdpbmcuJykgfSB9KSxcbiAgfSk7XG5cbiAgY29uc3QgbGVhdmUgPSBkcmF3RmxvYXRpbmcoZWwsIHBsdWdpbiwgaG9zdCk7XG5cbiAgLy8gQSBzdGFuZGFyZCBhY3Rpb24gaGFzIGl0cyBpY29uLCBsYWJlbCBhbmQgbG9vayBhbHJlYWR5LiBgZGVsZXRlYCBhbmQgYHJlbW92ZWAgYXNrIGZpcnN0LlxuICBjb25zdCBhY3Rpb25zID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnU3RhbmRhcmQgYWN0aW9ucycpLCB7IGxhYmVsOiAnU3RhbmRhcmQgYWN0aW9ucycgfSk7XG4gIGZvciAoY29uc3QgaWQgb2YgT2JqZWN0LmtleXModWkuU1RBTkRBUkRfQUNUSU9OUykgYXMgQWN0aW9uSWRbXSkge1xuICAgIHVpLmFjdGlvbihhY3Rpb25zLCBpZCwgeyBhcHAsIHN1YmplY3Q6ICdFeGFtcGxlJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UodWkuU1RBTkRBUkRfQUNUSU9OU1tpZF0ubGFiZWwpIH0pO1xuICB9XG4gIHJldHVybiBsZWF2ZTtcbn1cbiIsICIvLyB1aS5mbG9hdGluZ0J1dHRvbjogYSB0YWIgb24gdGhlIGJvdHRvbSBlZGdlIG9mIHRoZSB2aWV3LCB3aXRoIGEgc21hbGwgY29udmVyc2F0aW9uIGluIGl0cyBwYW5lbC5cbmltcG9ydCB7IHVpLCB0eXBlIEZsb2F0aW5nUGVlayB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFB1dHMgdGhlIHRhYiBvdmVyIGBob3N0YCBhbmQgaXRzIGNvbnRyb2xzIGluIGBlbGAuIFJldHVybnMgd2hhdCByZW1vdmVzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdGbG9hdGluZyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBob3N0OiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICAvLyBBIHBhcnQgbmV3ZXIgdGhhbiB0aGUgYXBwIGl0IHJ1bnMgaW4gaXMgbm90IHRoZXJlOiBsZWF2ZSBpdHMgc2VjdGlvbiBvdXQgcmF0aGVyIHRoYW4gYnJlYWsgdGhlIHBhZ2UuXG4gIGlmICghdWkuZmxvYXRpbmdCdXR0b24pIHJldHVybiAoKSA9PiB7fTtcbiAgbGV0IHBlZWs6IEZsb2F0aW5nUGVlayB8IG51bGwgPSBudWxsO1xuICBjb25zdCBjbG9zZVBlZWsgPSAoKSA9PiB7XG4gICAgcGVlaz8uY2xvc2UoKTtcbiAgICBwZWVrID0gbnVsbDtcbiAgfTtcbiAgY29uc3Qgb3JiID0gdWkuZmxvYXRpbmdCdXR0b24oaG9zdCwge1xuICAgIHN0YXRlOiB7IHJlcGx5OiB0cnVlIH0sXG4gICAgc2l6ZTogcGx1Z2luLmRhdGEucGFuZWxTaXplLFxuICAgIG9uUmVzaXplOiAoc2l6ZSkgPT4ge1xuICAgICAgcGx1Z2luLmRhdGEucGFuZWxTaXplID0gc2l6ZTtcbiAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICB9LFxuICAgIGF0OiBwbHVnaW4uZGF0YS50YWJBdCxcbiAgICBvbk1vdmU6IChhdCkgPT4ge1xuICAgICAgcGx1Z2luLmRhdGEudGFiQXQgPSBhdDtcbiAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICB9LFxuICAgIC8vIE9wZW5pbmcgaXQgcmVhZHMgdGhlIHJlcGx5LlxuICAgIG9uVG9nZ2xlOiAob3BlbikgPT4ge1xuICAgICAgaWYgKCFvcGVuKSByZXR1cm47XG4gICAgICBjbG9zZVBlZWsoKTtcbiAgICAgIG9yYi5zZXRTdGF0ZSh7fSk7XG4gICAgfSxcbiAgfSk7XG4gIG9yYi5wYW5lbC50aXRsZSh7IHRleHQ6ICdSZWFkaW5nIGxpc3QnLCB0b25lOiAnYWNjZW50Jywgc3RhdHVzTGFiZWw6ICdPcGVuJyB9KTtcbiAgY29uc3QgdGFsayA9IHVpLmNoYXQob3JiLnBhbmVsLmJvZHkpO1xuICBjb25zdCBzYXkgPSAodGV4dDogc3RyaW5nKSA9PiB1aS50aHJlYWRUZXh0KHRhbGsubWVzc2FnZSh7IHNpZGU6ICdlbmQnIH0pLmJvZHksIHRleHQpO1xuICB1aS50aHJlYWRUZXh0KHRhbGsubWVzc2FnZSh7IGF1dGhvcjogJ0FkYScsIGljb246ICd1c2VyJyB9KS5ib2R5LCAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jyk7XG4gIHVpLmJ1dHRvbihvcmIucGFuZWwuYWN0aW9ucywgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdjaGVjaycsIGxhYmVsOiAnTWFyayBhcyBkb25lJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0RvbmUnKSB9KTtcbiAgdWkuY29tcG9zZXIob3JiLnBhbmVsLmZvb3QsIHsgbGF5b3V0OiAnY2FyZCcsIHN1Ym1pdEljb246ICdhcnJvdy11cCcsIHBsYWNlaG9sZGVyOiAnUmVwbHlcdTIwMjYnLCBvblN1Ym1pdDogKHRleHQpID0+IHZvaWQgc2F5KHRleHQpIH0pO1xuXG4gIGNvbnN0IGNvbnRyb2xzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRmxvYXRpbmcgYnV0dG9uJyksIHsgbGFiZWw6ICdGbG9hdGluZyBidXR0b24nIH0pO1xuICB1aS5idXR0b24oY29udHJvbHMsIHtcbiAgICB0ZXh0OiAnUGVlaycsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgb3JiLnNldE9wZW4oZmFsc2UpO1xuICAgICAgY29uc3Qgc2hvd24gPSBvcmIucGVlayh7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgdG9uZTogJ2FjY2VudCcsIHN0YXR1c0xhYmVsOiAnT3BlbicsIHRleHQ6ICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nLCBvbkNsaWNrOiAoKSA9PiBvcmIuc2V0T3Blbih0cnVlKSB9KTtcbiAgICAgIHBlZWsgPSBzaG93bjtcbiAgICAgIHVpLmJ1dHRvbihzaG93bi5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Rpc21pc3MnLCBvbkNsaWNrOiBjbG9zZVBlZWsgfSk7XG4gICAgICB1aS5idXR0b24oc2hvd24ucGlja3MsIHtcbiAgICAgICAgdGV4dDogJ05vdCB5ZXQnLFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgICAgc2F5KCdOb3QgeWV0LicpO1xuICAgICAgICAgIG9yYi5zZXRPcGVuKHRydWUpO1xuICAgICAgICB9LFxuICAgICAgfSk7XG4gICAgfSxcbiAgfSk7XG4gIHJldHVybiAoKSA9PiBvcmIuZGVzdHJveSgpO1xufVxuIiwgIi8vIEJ1dHRvbnMgYW5kIGZvcm0gY29udHJvbHMuIGB1aS5zZXR0aW5ncy5zZWN0aW9uYCBpcyBhIGhlYWRpbmcgYW5kIGl0cyBjb250YWluZXIsIGluIGEgdmlldyBhcyBpbiBhIHNldHRpbmdzIHRhYi5cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5cbi8qKiBSZXR1cm5zIHdoYXQgZnJlZXMgdGhlIHBhZ2UncyBlZGl0b3IsIGZvciB3aGVuIHRoZSBwYWdlIGlzIGRyYXduIG92ZXIuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0lucHV0cyhlbDogSFRNTEVsZW1lbnQsIGFwcDogQXBwKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IGJ1dHRvbnMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCdXR0b25zJyksIHsgbGFiZWw6ICdCdXR0b24gdmFyaWFudHMnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGVmYXVsdCcgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdQcmltYXJ5JywgdmFyaWFudDogJ3ByaW1hcnknIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGFuZ2VyJywgdmFyaWFudDogJ2RhbmdlcicgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdMaW5rJywgdmFyaWFudDogJ2xpbmsnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdzZXR0aW5ncycsIGxhYmVsOiAnQ29uZmlndXJlJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ1ByZXNzZWQnLCBwcmVzc2VkOiB0cnVlIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnRGlzYWJsZWQnLCBkaXNhYmxlZDogdHJ1ZSB9KTtcblxuICBjb25zdCBmaWVsZHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRmllbGRzJyk7XG4gIC8vIEEgZmllbGQgbmFtZXMgaXRzIGNvbnRyb2wgYW5kIHNob3dzIGl0cyBoaW50IGFuZCBlcnJvci5cbiAgY29uc3QgbmFtZSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ05hbWUnLCBoaW50OiAnU2hvd24gaW4gdGhlIGxpc3RzLicsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChuYW1lLmNvbnRyb2wsIHsgdmFsdWU6ICdSZWFkaW5nIGxpc3QnLCBvbklucHV0OiAodikgPT4gbmFtZS5zZXRFcnJvcih2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpIH0pO1xuICBjb25zdCBrZXkgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdBUEkga2V5JywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KGtleS5jb250cm9sLCB7IHNlY3JldDogdHJ1ZSwgcGxhY2Vob2xkZXI6ICdQYXN0ZSB0aGUga2V5JyB9KTtcbiAgY29uc3Qgbm90ZSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0Rlc2NyaXB0aW9uJywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KG5vdGUuY29udHJvbCwgeyBtdWx0aWxpbmU6IHRydWUsIHJvd3M6IDMsIHBsYWNlaG9sZGVyOiAnV2hhdCB0aGUgaXRlbSBpcyBmb3InIH0pO1xuICB1aS50ZXh0SW5wdXQodWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnRHVlJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgdHlwZTogJ2RhdGUnLCB2YWx1ZTogJzIwMjYtMDMtMDUnIH0pO1xuICB1aS50ZXh0SW5wdXQodWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnQmlsbGluZyBtb250aCcsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IHR5cGU6ICdtb250aCcsIHZhbHVlOiAnMjAyNi0wMycgfSk7XG4gIGNvbnN0IGludmFsaWQgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdMaW1pdCcsIGlubGluZTogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KGludmFsaWQuY29udHJvbCwgeyB0eXBlOiAnbnVtYmVyJywgdmFsdWU6ICcwJyB9KTtcbiAgaW52YWxpZC5zZXRFcnJvcignRW50ZXIgYSBudW1iZXIgYWJvdmUgMC4nKTtcbiAgY29uc3Qga2luZCA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0tpbmQnLCBpbmxpbmU6IHRydWUgfSk7XG4gIHVpLmRyb3Bkb3duKGtpbmQuY29udHJvbCwgeyBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGluaycgfV0sIHZhbHVlOiAnbm90ZScgfSk7XG5cbiAgY29uc3Qgc3dpdGNoZXMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnU3dpdGNoZXMgYW5kIHNsaWRlcnMnKTtcbiAgY29uc3QgdG9nZ2xlcyA9IHVpLnRvb2xiYXIoc3dpdGNoZXMsIHsgbGFiZWw6ICdTd2l0Y2hlcycgfSk7XG4gIHVpLnRvZ2dsZSh0b2dnbGVzLCB7IHZhbHVlOiB0cnVlLCBsYWJlbDogJ1Nob3cgZmluaXNoZWQgaXRlbXMnIH0pO1xuICB1aS50b2dnbGUodG9nZ2xlcywgeyB2YWx1ZTogZmFsc2UsIGxhYmVsOiAnU3luYyBpdGVtcycsIGRpc2FibGVkOiB0cnVlIH0pO1xuICB1aS5zbGlkZXIodWkuZmllbGQoc3dpdGNoZXMsIHsgbGFiZWw6ICdJdGVtcyBwZXIgcGFnZScsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IG1pbjogMTAsIG1heDogNTAsIHN0ZXA6IDUsIHZhbHVlOiAyNSwgbGFiZWw6ICdJdGVtcyBwZXIgcGFnZScsIG9uQ2hhbmdlOiAoKSA9PiB7fSB9KTtcblxuICBjb25zdCBsaXN0cyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdMaXN0cyB0byBwaWNrIGZyb20nKTtcbiAgdWkuY2hlY2tMaXN0KHVpLmZpZWxkKGxpc3RzLCB7IGxhYmVsOiAnU2hvdyBraW5kcycsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFtcbiAgICAgIHsgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGVzJywgZGV0YWlsOiAnTWFya2Rvd24gZmlsZXMgaW4gdGhpcyBwcm9qZWN0JyB9LFxuICAgICAgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGlua3MnIH0sXG4gICAgICB7IHZhbHVlOiAnZmlsZScsIHRleHQ6ICdGaWxlcycsIGRldGFpbDogJ05vdCBzdXBwb3J0ZWQgeWV0JywgZGlzYWJsZWQ6IHRydWUgfSxcbiAgICBdLFxuICAgIHZhbHVlOiBbJ25vdGUnLCAnbGluayddLFxuICB9KTtcbiAgdWkuY2hvaWNlTGlzdCh1aS5maWVsZChsaXN0cywgeyBsYWJlbDogJ09wZW4gaXRlbXMgaW4nLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBpbmRpY2F0b3I6ICdyYWRpbycsXG4gICAgb3B0aW9uczogW1xuICAgICAgeyB2YWx1ZTogJ3RhYicsIHRleHQ6ICdBIG5ldyB0YWInLCBkZXRhaWw6ICdLZWVwcyB0aGlzIHZpZXcgb3BlbicsIGljb246ICdwbHVzLXNxdWFyZScsIHRhZzogJ0RlZmF1bHQnLCBrZXk6ICcxJyB9LFxuICAgICAgeyB2YWx1ZTogJ3NwbGl0JywgdGV4dDogJ0Egc3BsaXQnLCBpY29uOiAnY29sdW1ucy0yJywga2V5OiAnMicgfSxcbiAgICAgIHsgdmFsdWU6ICd3aW5kb3cnLCB0ZXh0OiAnQSBuZXcgd2luZG93JywgaWNvbjogJ2FwcC13aW5kb3cnLCBrZXk6ICczJywgZGlzYWJsZWQ6IHRydWUgfSxcbiAgICBdLFxuICAgIHZhbHVlOiAndGFiJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuXG4gIGNvbnN0IGdyaWRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0ljb24gYW5kIGNvbG91ciBncmlkcycpO1xuICB1aS5waWNrZXJHcmlkKHVpLmZpZWxkKGdyaWRzLCB7IGxhYmVsOiAnSWNvbicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFsnZm9sZGVyJywgJ3N0YXInLCAnYm9vaycsICdtdXNpYycsICdjb2RlJ10ubWFwKChuYW1lKSA9PiAoeyB2YWx1ZTogbmFtZSwgbGFiZWw6IG5hbWUsIGljb246IG5hbWUgfSkpLFxuICAgIHZhbHVlOiAnZm9sZGVyJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuICB1aS5waWNrZXJHcmlkKHVpLmZpZWxkKGdyaWRzLCB7IGxhYmVsOiAnQ29sb3VyJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogWydyZWQnLCAnb3JhbmdlJywgJ2dyZWVuJywgJ2JsdWUnLCAncHVycGxlJ10ubWFwKChuYW1lKSA9PiAoeyB2YWx1ZTogbmFtZSwgbGFiZWw6IG5hbWUsIGNvbG9yOiBgdmFyKC0tY29sb3ItJHtuYW1lfSlgIH0pKSxcbiAgICB2YWx1ZTogJ2JsdWUnLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG5cbiAgY29uc3QgY29tcG9zZSA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb21wb3NlcicpO1xuICB1aS5jb21wb3Nlcihjb21wb3NlLCB7XG4gICAgcGxhY2Vob2xkZXI6ICdBZGQgYSBjb21tZW50JywgaGludDogJ0VudGVyIHNlbmRzLCBTaGlmdCtFbnRlciBzdGFydHMgYSBuZXcgbGluZS4nLFxuICAgIG9uQXR0YWNoOiAoKSA9PiBbeyBuYW1lOiAnbm90ZXMubWQnIH1dLFxuICAgIG9uU3VibWl0OiAodGV4dCkgPT4gdm9pZCB1aS5ub3RpY2UoYFNlbnQ6ICR7dGV4dH1gKSxcbiAgfSk7XG5cbiAgLy8gTWFya2Rvd24gdGhhdCBpcyBub3QgYSBmaWxlIGlzIHdyaXR0ZW4gaW4gdGhlIGFwcCdzIG93biBlZGl0b3IsIG5vdCBpbiBhIHRleHQgYm94LlxuICBjb25zdCBtYXJrZG93biA9IHVpLmZpZWxkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNYXJrZG93bicpLCB7IGxhYmVsOiAnTm90ZXMnLCBoaW50OiAnTWFya2Rvd24gd29ya3MuJywgZmlsbDogdHJ1ZSB9KTtcbiAgY29uc3Qgbm90ZXMgPSB1aS5tYXJrZG93bkZpZWxkKGFwcCwgbWFya2Rvd24uY29udHJvbCwgeyB2YWx1ZTogJ1JlYWQgdGhlICoqZmlyc3QqKiBjaGFwdGVyLlxcblxcbi0gWyBdIHRha2Ugbm90ZXMnLCByb3dzOiAzIH0pO1xuICByZXR1cm4gKCkgPT4gbm90ZXMuZGVzdHJveSgpO1xufVxuIiwgIi8vIEEgdG9vbGJhciBvdmVyIHRoZSBpdGVtcywgc2hvd24gYXMgZ3JvdXBlZCBsaXN0IHJvd3Mgb3IgYXMgYSB0YWJsZS5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgU1RBVFVTRVMsIHN0YXR1c09mLCB0eXBlIEl0ZW0gfSBmcm9tICcuLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1NZW51LCBpdGVtVGFibGUsIG9wZW5JdGVtIH0gZnJvbSAnLi4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSXRlbUZpbHRlciB7XG4gIHF1ZXJ5OiBzdHJpbmc7XG4gIGtpbmQ6IHN0cmluZztcbiAgbGF5b3V0OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SXRlbXMoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgZmlsdGVyOiBJdGVtRmlsdGVyKTogdm9pZCB7XG4gIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdJdGVtIGZpbHRlcnMnIH0pO1xuICB1aS5zZWFyY2hJbnB1dChiYXIsIHtcbiAgICBwbGFjZWhvbGRlcjogJ1NlYXJjaCBpdGVtcycsIHZhbHVlOiBmaWx0ZXIucXVlcnksXG4gICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICBmaWx0ZXIucXVlcnkgPSBxO1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICB1aS5kcm9wZG93bihiYXIsIHtcbiAgICBsYWJlbDogJ0tpbmQnLCBjb21wYWN0OiB0cnVlLCB2YWx1ZTogZmlsdGVyLmtpbmQsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdhbGwnLCB0ZXh0OiAnQWxsIGtpbmRzJyB9LCB7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlcycgfSwgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGlua3MnIH1dLFxuICAgIG9uQ2hhbmdlOiAoa2luZCkgPT4ge1xuICAgICAgZmlsdGVyLmtpbmQgPSBraW5kO1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICB1aS5zZWdtZW50ZWQoYmFyLCB7XG4gICAgbGFiZWw6ICdWaWV3OicsIHZhbHVlOiBmaWx0ZXIubGF5b3V0LFxuICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnbGlzdCcsIHRleHQ6ICdMaXN0JyB9LCB7IHZhbHVlOiAndGFibGUnLCB0ZXh0OiAnVGFibGUnIH1dLFxuICAgIG9uQ2hhbmdlOiAobGF5b3V0KSA9PiB7XG4gICAgICBmaWx0ZXIubGF5b3V0ID0gbGF5b3V0O1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICAvLyBgaGVsLXRvb2xiYXItZW5kYCBwdXNoZXMgYSBidXR0b24gdG8gdGhlIGZhciBlbmQgb2YgYSB0b29sYmFyLlxuICB1aS5idXR0b24oYmFyLCB7IHRleHQ6ICdBZGQgaXRlbScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4uYWRkSXRlbSgpIH0pLmVsLmNsYXNzTGlzdC5hZGQoJ2hlbC10b29sYmFyLWVuZCcpO1xuXG4gIGNvbnN0IGxpc3QgPSBlbC5jcmVhdGVEaXYoKTtcbiAgY29uc3QgZHJhdyA9ICgpOiB2b2lkID0+IHtcbiAgICBsaXN0LmVtcHR5KCk7XG4gICAgY29uc3QgcSA9IGZpbHRlci5xdWVyeS50b0xvd2VyQ2FzZSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gcGx1Z2luLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpLm5hbWUudG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxKSAmJiAoZmlsdGVyLmtpbmQgPT09ICdhbGwnIHx8IGkua2luZCA9PT0gZmlsdGVyLmtpbmQpKTtcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkge1xuICAgICAgdWkuZW1wdHlTdGF0ZShsaXN0LCBwbHVnaW4uZGF0YS5pdGVtcy5sZW5ndGggPyAnTm8gaXRlbXMgbWF0Y2guJyA6ICdObyBpdGVtcyB5ZXQuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChmaWx0ZXIubGF5b3V0ID09PSAndGFibGUnKSBpdGVtVGFibGUobGlzdCwgcGx1Z2luLCBpdGVtcyk7XG4gICAgZWxzZSBkcmF3R3JvdXBzKGxpc3QsIHBsdWdpbiwgaXRlbXMpO1xuICB9O1xuICBkcmF3KCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdHcm91cHMoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbXM6IEl0ZW1bXSk6IHZvaWQge1xuICBjb25zdCBkZXRhaWxlZCA9IHBsdWdpbi5kYXRhLmRlbnNpdHkgPT09ICdkZXRhaWxlZCc7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3Qgcm93cyA9IGl0ZW1zLmZpbHRlcigoaSkgPT4gaS5zdGF0dXMgPT09IHN0YXR1cy5pZCk7XG4gICAgaWYgKCFyb3dzLmxlbmd0aCkgY29udGludWU7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IHN0YXR1cy50ZXh0LCBjb3VudDogcm93cy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIHJvd3MpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwge1xuICAgICAgICB0aXRsZTogaXRlbS5uYW1lLFxuICAgICAgICBkb3Q6IHsgdG9uZTogc3RhdHVzT2YoaXRlbSkudG9uZSwgbGFiZWw6IHN0YXR1c09mKGl0ZW0pLnRleHQgfSxcbiAgICAgICAgdGFnOiBpdGVtLnBpbm5lZCA/ICdQaW5uZWQnIDogdW5kZWZpbmVkLFxuICAgICAgICBtZXRhOiBpdGVtLmtpbmQsXG4gICAgICAgIC8vIFRoZSBkZXRhaWxlZCBkZW5zaXR5IGFkZHMgYSBzZWNvbmQgbGluZSBhbmQgYSBsaW5lIG9mIGNoaXBzLlxuICAgICAgICBzdWI6IGRldGFpbGVkID8gYCR7c3RhdHVzT2YoaXRlbSkudGV4dH0gXHUwMEI3IGFkZGVkIGZyb20gdGhlIHNhbXBsZWAgOiB1bmRlZmluZWQsXG4gICAgICAgIGNoaXBzOiBkZXRhaWxlZCAmJiBpdGVtLnBpbm5lZCA/IFt7IHRleHQ6ICdwaW5uZWQnLCB0b25lOiAnYWNjZW50JyB9LCBpdGVtLmtpbmRdIDogdW5kZWZpbmVkLFxuICAgICAgICBhY3Rpb25zOiBbeyBpY29uOiAncGVuY2lsJywgbGFiZWw6ICdSZW5hbWUnLCBpZDogJ3JlbmFtZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9XSxcbiAgICAgICAgb25DbGljazogKCkgPT4gdm9pZCBvcGVuSXRlbShwbHVnaW4sIGl0ZW0pLFxuICAgICAgICBtZW51OiAoKSA9PiBpdGVtTWVudShwbHVnaW4sIGl0ZW0pLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gUGFydHMgdGhhdCB0ZWxsIHRoZSB1c2VyIGhvdyB0aGluZ3Mgc3RhbmQ6IG1lc3NhZ2VzLCBsYWJlbHMsIHJlYWRpbmdzLCBhbmQgd2hhdCB0byBzaG93IHdpdGggbm90aGluZyB0byBzaG93LlxuaW1wb3J0IHsgdWksIHR5cGUgVG9uZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi4vZGF0YSc7XG5cbmNvbnN0IFRPTkVTOiBUb25lW10gPSBbJ2RlZmF1bHQnLCAnYWNjZW50JywgJ3N1Y2Nlc3MnLCAnd2FybmluZycsICdkYW5nZXInXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdTdGF0dXMoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIHVpLmhlcm8odWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0hlcm8nKSwge1xuICAgIHRpdGxlOiAnUGxhbiB5b3VyIGdhcmRlbicsXG4gICAgbGVhZDogJ0JlZHMsIHNlZWRzIGFuZCBhIGNhbGVuZGFyLCBmcm9tIHlvdXIgbm90ZXMuJyxcbiAgICBhY3Rpb25zOiBbeyB0ZXh0OiAnR2V0IHN0YXJ0ZWQnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdHZXQgc3RhcnRlZCcpIH0sIHsgdGV4dDogJ1NlZSBwcmljaW5nJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1NlZSBwcmljaW5nJykgfV0sXG4gIH0pO1xuXG4gIGNvbnN0IGNhbGxvdXRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhbGxvdXRzJyk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2luZm8nLCB0ZXh0OiAnSXRlbXMgYXJlIHNhdmVkIGluIHRoaXMgcHJvamVjdC4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdhY2NlbnQnLCB0ZXh0OiAnMiBpdGVtcyBhcmUgd2FpdGluZyBmb3IgeW91LicsIGFjdGlvbjogeyB0ZXh0OiAnUmV2aWV3Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ05vdGhpbmcgdG8gcmV2aWV3LicpIH0gfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ3N1Y2Nlc3MnLCB0ZXh0OiAnRXZlcnl0aGluZyBpcyB1cCB0byBkYXRlLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ3dhcm5pbmcnLCB0ZXh0OiAnVGhpcyBsaW5rIGhhcyBub3QgYmVlbiBjaGVja2VkIGZvciBhIG1vbnRoLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2RhbmdlcicsIHRleHQ6ICdDb3VsZCBub3QgcmVhY2ggdGhlIHNlcnZlci4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdhY2NlbnQnLCBzb2xpZDogdHJ1ZSwgdGV4dDogJ0FuIGFnZW50IGlzIHdhaXRpbmcgb24geW91LicgfSk7XG5cbiAgLy8gQSBzZXR0aW5ncyByb3cncyBjb250cm9sIGFyZWEgbGF5cyBzbWFsbCB0aGluZ3Mgb3V0IHNpZGUgYnkgc2lkZS4gKGB1aS50b29sYmFyYCBpcyBmb3IgY29udHJvbHMuKVxuICBjb25zdCBsYWJlbHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQmFkZ2VzLCBkb3RzLCBjb3VudHMsIGNoaXBzLCBhdmF0YXJzIGFuZCBzd2F0Y2hlcycpO1xuICBjb25zdCByb3cgPSAobmFtZTogc3RyaW5nKSA9PiBuZXcgdWkuc2V0dGluZ3Mucm93KGxhYmVscykuc2V0TmFtZShuYW1lKS5jb250cm9sRWw7XG4gIHVpLnNldHRpbmdzLnRpcChuZXcgdWkuc2V0dGluZ3Mucm93KGxhYmVscykuc2V0TmFtZSgnUm93IHdpdGggYSB0aXAnKS5zZXREZXNjKCdPbmx5IHRoZSBzaG9ydCBsaW5lIHNob3dzLicpLm5hbWVFbCwgJ0xvbmcgZGV0YWlsIGdvZXMgaW4gdGhpcyBpbmZvIGljb24uJyk7XG4gIGNvbnN0IGJhZGdlcyA9IHJvdygnQmFkZ2VzJyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuYmFkZ2UoYmFkZ2VzLCB0b25lLCB0b25lKTtcbiAgY29uc3QgZG90cyA9IHJvdygnU3RhdHVzIGRvdHMnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5zdGF0dXNEb3QoZG90cywgdG9uZSwgdG9uZSk7XG4gIHVpLnN0YXR1c0RvdChkb3RzLCAnd2FybmluZycsICdXYWl0aW5nIGZvciB5b3UnLCB7IHB1bHNlOiB0cnVlIH0pO1xuICBjb25zdCB3b3JkcyA9IHJvdygnU3RhdHVzIHRleHQnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5zdGF0dXNUZXh0KHdvcmRzLCB0b25lLCB0b25lKTtcbiAgY29uc3QgY291bnRzID0gcm93KCdDb3VudHMnKTtcbiAgdWkuY291bnRCYWRnZShjb3VudHMsIDMsIHsgbGFiZWw6ICd1bnJlYWQnIH0pO1xuICB1aS5jb3VudEJhZGdlKGNvdW50cywgMTIsIHsgbGFiZWw6ICd3YWl0aW5nJywgdG9uZTogJ2RhbmdlcicsIGljb246ICdjaXJjbGUtaGVscCcgfSk7XG4gIGNvbnN0IGNoaXBzID0gcm93KCdDaGlwcycpO1xuICB1aS5jaGlwKGNoaXBzLCAncHJvamVjdCcpO1xuICB1aS5jaGlwKGNoaXBzLCAnZHJhZnQnLCB7IHRvbmU6ICdhY2NlbnQnLCBvblJlbW92ZTogKCkgPT4ge30gfSk7XG4gIHVpLmNoaXAoY2hpcHMsICdicm9rZW4nLCB7IHRvbmU6ICdkYW5nZXInIH0pO1xuICBjb25zdCBwZW9wbGUgPSByb3coJ0F2YXRhcnMnKTtcbiAgZm9yIChjb25zdCBzaXplIG9mIFsnc21hbGwnLCAnbWVkaXVtJywgJ2xhcmdlJ10gYXMgY29uc3QpIHVpLmF2YXRhcihwZW9wbGUsIHsgdGV4dDogJ0FkYSBMb3ZlbGFjZScsIHNpemUgfSk7XG4gIHVpLmF2YXRhcihwZW9wbGUsIHsgdGV4dDogJyszJyB9KTtcbiAgY29uc3QgdmFsdWVzID0gcm93KCdTd2F0Y2hlcycpO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdjb2xvcicsIHZhbHVlOiAndmFyKC0taW50ZXJhY3RpdmUtYWNjZW50KScsIGxhYmVsOiAnLS1pbnRlcmFjdGl2ZS1hY2NlbnQnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdyYWRpdXMnLCB2YWx1ZTogJ3ZhcigtLXJhZGl1cy1tKScsIGxhYmVsOiAnLS1yYWRpdXMtbScgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3NoYWRvdycsIHZhbHVlOiAndmFyKC0tc2hhZG93LXMpJywgbGFiZWw6ICctLXNoYWRvdy1zJyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnc2l6ZScsIHZhbHVlOiAndmFyKC0tc2l6ZS00LTYpJywgbGFiZWw6ICctLXNpemUtNC02JyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnZm9udC1mYW1pbHknLCB2YWx1ZTogJ3ZhcigtLWZvbnQtbW9ub3NwYWNlKScsIGxhYmVsOiAnLS1mb250LW1vbm9zcGFjZScgfSk7XG5cbiAgY29uc3QgcmVhZGluZ3MgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTWV0ZXJzJyk7XG4gIGNvbnN0IGlubGluZSA9IG5ldyB1aS5zZXR0aW5ncy5yb3cocmVhZGluZ3MpLnNldE5hbWUoJ0lubGluZScpLmNvbnRyb2xFbDtcbiAgdWkubWV0ZXIoaW5saW5lLCB7IGxhYmVsOiAnU3RvcmFnZScsIHZhbHVlOiAzMCwgdGV4dDogJzMwJScsIHRvbmU6ICdzdWNjZXNzJyB9KTtcbiAgdWkubWV0ZXIoaW5saW5lLCB7IGxhYmVsOiAnUXVvdGEnLCB2YWx1ZTogNzUsIHRleHQ6ICc3NSUnLCB0b25lOiAnd2FybmluZycgfSk7XG4gIHVpLm1ldGVyKHJlYWRpbmdzLCB7IGxheW91dDogJ3N0YWNrZWQnLCBsYWJlbDogJ01vbnRobHkgYnVkZ2V0JywgdmFsdWU6IDk2LCB0ZXh0OiAnJDQ4IG9mICQ1MCcsIHN1YjogJ3Jlc2V0cyBpbiAzIGRheXMnLCB0b25lOiAnZGFuZ2VyJyB9KTtcblxuICBjb25zdCBhZGRlZCA9IFsyLCA1LCAzLCAwLCA2LCA4LCA0LCA3LCAxLCA5XS5tYXAoKHZhbHVlLCBpKSA9PiAoeyBkYXk6IGBOb3YgJHtpICsgMTJ9YCwgdmFsdWUgfSkpO1xuICBjb25zdCBjaGFydCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCYXIgY2hhcnQnKTtcbiAgdWkuYmFyQ2hhcnQoY2hhcnQsIHtcbiAgICBsYWJlbDogJ0l0ZW1zIGFkZGVkIHBlciBkYXknLFxuICAgIGJ1Y2tldHM6IGFkZGVkLm1hcCgoeyBkYXksIHZhbHVlIH0pID0+ICh7IGtleTogZGF5LCB2YWx1ZSwgdGl0bGU6IGAke2RheX06ICR7Y291bnQodmFsdWUsICdpdGVtJyl9YCB9KSksXG4gIH0pO1xuICAvLyBBIGNoYXJ0IGlzIHJlYWQgYXMgb25lIGltYWdlOiBwdXQgdGhlIGZpZ3VyZXMgdGhhdCBtYXR0ZXIgaW4gdGV4dCBiZXNpZGUgaXQuXG4gIGNvbnN0IG1vc3QgPSBhZGRlZC5yZWR1Y2UoKGEsIGIpID0+IChiLnZhbHVlID4gYS52YWx1ZSA/IGIgOiBhKSk7XG4gIGNvbnN0IHRvdGFsID0gYWRkZWQucmVkdWNlKChzdW0sIGQpID0+IHN1bSArIGQudmFsdWUsIDApO1xuICB1aS5zdGF0dXNUZXh0KGNoYXJ0LCBgJHtjb3VudCh0b3RhbCwgJ2l0ZW0nKX0gYWRkZWQ7IHRoZSBtb3N0LCAke21vc3QudmFsdWV9LCBvbiAke21vc3QuZGF5fS5gKTtcblxuICBjb25zdCB3YWl0aW5nID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xvYWRpbmcnKTtcbiAgdWkubG9hZGluZ1N0YXRlKHdhaXRpbmcsICdMb2FkaW5nIGl0ZW1zXHUyMDI2Jyk7XG4gIHVpLmxvYWRpbmdTdGF0ZSh3YWl0aW5nLCAnSW1wb3J0aW5nJywgeyBwcm9ncmVzczogMC40IH0pO1xuICAvLyBBIHZpZXcgdGhhdCByZWRyYXdzIHdoaWxlIGl0IHdhaXRzIGtlZXBzIG9uZSBsaW5lLCBzbyB0aGUgZGVsYXkgYmVmb3JlIGl0IHNob3dzIGlzIG5vdCBzdGFydGVkIGFnYWluLlxuICB1aS5sb2FkaW5nTGluZSgpLmRyYXcod2FpdGluZywgJ1JlYWRpbmcgaXRlbXNcdTIwMjYnKTtcblxuICB1aS5lbXB0eVN0YXRlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdFbXB0eSBzdGF0ZScpLCAnTm8gaXRlbXMgeWV0LicpO1xuICB1aS5lcnJvclN0YXRlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdFcnJvciBzdGF0ZScpLCAnQ291bGQgbm90IGxvYWQgdGhlIGl0ZW1zLicsICgpID0+IHZvaWQgdWkubm90aWNlKCdUcnlpbmcgYWdhaW4uJykpO1xuICBjb25zdCBzbWFsbCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdJbmxpbmUgc3RhdGVzLCBmb3IgYSBzZXR0aW5ncyBsaXN0Jyk7XG4gIHVpLmVtcHR5U3RhdGUoc21hbGwsICdObyBhY2NvdW50cyB5ZXQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgdWkuZXJyb3JTdGF0ZShzbWFsbCwgJ0NvdWxkIG5vdCBjb25uZWN0LicsICgpID0+IHt9LCB7IHZhcmlhbnQ6ICdpbmxpbmUnLCByZXRyeUxhYmVsOiAnUmVjb25uZWN0JyB9KTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUdBLElBQUFBLG1CQUF1QjtBQUd2QixJQUFBQyxvQkFBMEM7OztBQ2tCbkMsSUFBTSxXQUFtRjtBQUFBLEVBQzlGLEVBQUUsSUFBSSxRQUFRLE1BQU0sU0FBUyxNQUFNLFVBQVU7QUFBQSxFQUM3QyxFQUFFLElBQUksU0FBUyxNQUFNLFNBQVMsTUFBTSxTQUFTO0FBQUEsRUFDN0MsRUFBRSxJQUFJLFFBQVEsTUFBTSxRQUFRLE1BQU0sVUFBVTtBQUM5QztBQUdPLElBQU0sUUFBUSxDQUFDLEdBQVcsU0FBaUIsR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLE1BQU0sSUFBSSxLQUFLLEdBQUc7QUFFNUUsSUFBTSxXQUFXLENBQUMsU0FBZSxTQUFTLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxLQUFLLE1BQU0sS0FBSyxTQUFTLENBQUM7QUFFaEcsSUFBTSxPQUFlO0FBQUEsRUFDbkIsRUFBRSxJQUFJLEtBQUssTUFBTSxnQkFBZ0IsTUFBTSxRQUFRLFFBQVEsU0FBUyxRQUFRLEtBQUs7QUFBQSxFQUM3RSxFQUFFLElBQUksS0FBSyxNQUFNLHFCQUFxQixNQUFNLFFBQVEsUUFBUSxRQUFRLFFBQVEsTUFBTTtBQUFBLEVBQ2xGLEVBQUUsSUFBSSxLQUFLLE1BQU0saUJBQWlCLE1BQU0sUUFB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LElBQUk7QUFDckQsU0FBSyxTQUFTO0FBRWQsVUFBTSxTQUFTLFVBQVUsU0FBWSxTQUFZLEtBQUssT0FBTyxDQUFDLE1BQU0sRUFBRSxXQUFXLE1BQU0sRUFBRSxLQUFLO0FBQzlGLFNBQUssT0FBTyxTQUFTLEtBQUssUUFBUSxNQUFNLElBQUksS0FBSyxRQUFRLEdBQUcsSUFBSTtBQUNoRSxTQUFLLEtBQUssUUFBUTtBQUNsQixVQUFNLEtBQUssS0FBSztBQUFBLEVBQ2xCO0FBQUEsRUFFQSxNQUFNLE9BQU8sTUFBMkI7QUFDdEMsVUFBTSxPQUFPLE1BQU0scUJBQUcsT0FBTyxLQUFLLEtBQUs7QUFBQSxNQUNyQyxPQUFPO0FBQUEsTUFBZSxPQUFPO0FBQUEsTUFBUSxPQUFPLEtBQUs7QUFBQSxNQUFNLFFBQVE7QUFBQSxNQUMvRCxVQUFVLENBQUMsTUFBTyxFQUFFLEtBQUssSUFBSSxPQUFPO0FBQUEsSUFDdEMsQ0FBQztBQUNELFFBQUksU0FBUyxLQUFNO0FBQ25CLFNBQUssT0FBTyxLQUFLLEtBQUs7QUFDdEIsVUFBTSxLQUFLLEtBQUs7QUFBQSxFQUNsQjtBQUFBLEVBRUEsTUFBTSxPQUFPLE1BQTJCO0FBQ3RDLFNBQUssS0FBSyxRQUFRLEtBQUssS0FBSyxNQUFNLE9BQU8sQ0FBQyxNQUFNLEVBQUUsT0FBTyxLQUFLLEVBQUU7QUFDaEUsVUFBTSxLQUFLLEtBQUs7QUFDaEIseUJBQUcsT0FBTyxXQUFXLEtBQUssSUFBSSxJQUFJLEVBQUUsTUFBTSxVQUFVLENBQUM7QUFBQSxFQUN2RDtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiY291bnQiLCAiY2FyZCIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJuYW1lIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiXQp9Cg==
