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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG4gIC8qKiBXaGVyZSB0aGUgZmxvYXRpbmcgYnV0dG9uJ3MgdGFiIHN0YW5kcyBhbG9uZyB0aGUgZWRnZS4gKi9cbiAgdGFiQXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gICAgdGFiQXQ6IHMudGFiQXQsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgY29uc3QgbGluZXMgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1R3by1saW5lIHJvd3MnKVxuICAgICAgLnNldERlc2MoJ1Nob3cgZGV0YWlscyB1bmRlciBlYWNoIGl0ZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJykub25DaGFuZ2UoKG9uKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLmRlbnNpdHkgPSBvbiA/ICdkZXRhaWxlZCcgOiAnY29tcGFjdCc7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pKTtcbiAgICAvLyBOYW1lcyB0aGUgc2F2ZWQga2V5LCBzbyBhIHByb2plY3QgbWF5IHNldCB0aGlzIHJvdyBmb3IgaXRzZWxmLlxuICAgIHVpLnNldHRpbmdzLnNhdmVzKGxpbmVzLCBwbHVnaW4sICdkZW5zaXR5JywgJ2NvbXBhY3QnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1N5bmMnKVxuICAgICAgLnNldERlc2MoJ05vdCBhdmFpbGFibGUgaW4gdGhpcyBzYW1wbGUuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb24oJ29mZicsICdPZmYnKSlcbiAgICAgIC5zZXREaXNhYmxlZCh0cnVlKTtcblxuICAgIGNvbnN0IGFjY2VzcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBY2Nlc3MnLCB7IGRlc2M6ICdEZW1vIHZhbHVlczogbm90aGluZyBpcyBzaGFyZWQuJyB9KTtcbiAgICBjb25zdCBjYXJkID0gdWkuc2V0dGluZ3MuY2FyZChhY2Nlc3MsIHsgbmFtZTogJ0l0ZW0gc3luYycsIGRlc2M6ICdzYW1wbGUnLCBpY29uOiAncmVmcmVzaC1jdycsIHN0YXR1czogeyB0ZXh0OiAnTm90IGNvbm5lY3RlZCcsIHRvbmU6ICd3YXJuaW5nJyB9IH0pO1xuICAgIHVpLmFjdGlvbihjYXJkLmhlYWQuY29udHJvbEVsLCAncmVjb25uZWN0JywgeyBvbkNsaWNrOiAoKSA9PiBjYXJkLnNldFN0YXR1cyh7IHRleHQ6ICdDb25uZWN0ZWQnLCB0b25lOiAnc3VjY2VzcycgfSkgfSk7XG4gICAgdWkuc2V0dGluZ3MudmF1bHRTY29wZShjYXJkLmJvZHksIHtcbiAgICAgIHZhbHVlOiBwbHVnaW4uZGF0YS5zY29wZSxcbiAgICAgIHZhdWx0czogW3sgaWQ6ICd3b3JrJywgbmFtZTogJ1dvcmsnIH0sIHsgaWQ6ICdub3RlcycsIG5hbWU6ICdOb3RlcycgfSwgeyBpZDogJ29sZCcsIG5hbWU6ICdBcmNoaXZlJywgZGlzYWJsZWQ6ICdDbG9zZWQgcHJvamVjdCcgfV0sXG4gICAgICBjb25maXJtQWxsOiAoKSA9PiB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnQWxsb3cgYWxsIHByb2plY3RzJywgbWVzc2FnZTogJ0xldCBldmVyeSBwcm9qZWN0IHVzZSBpdGVtIHN5bmM/JywgYWN0aW9uOiAnQWxsb3cgYWxsJyB9KSxcbiAgICAgIG9uQ2hhbmdlOiAoc2NvcGUpID0+IHtcbiAgICAgICAgcGx1Z2luLmRhdGEuc2NvcGUgPSBzY29wZTtcbiAgICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyUHJvamVjdHModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Byb2plY3RzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2F2ZWQuJyB9KSk7XG4gIH1cblxuICAvKiogVGhlIHR3byBwYXJ0cyB0aGF0IHNheSB3aGljaCBwcm9qZWN0LiBgPy5gOiBhIEhlbGVuaXRlIGZyb20gYmVmb3JlIERlY2VtYmVyIDIwMjYgZG9lcyBub3QgaGF2ZSB0aGVtLiAqL1xuICBwcml2YXRlIHJlbmRlclByb2plY3RzKHJvd3M6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgZmlsdGVyID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyb3dzKS5zZXROYW1lKCdQcm9qZWN0IGZpbHRlcicpLnNldERlc2MoJ0ZpcnN0IGluIHRoZSBoZWFkZXIgb2YgYSBwYWdlIHRoYXQgaG9sZHMgbW9yZSB0aGFuIG9uZSBwcm9qZWN0LicpO1xuICAgIGNvbnN0IGRyYXdGaWx0ZXIgPSAodmFsdWU6ICd0aGlzJyB8ICdhbGwnKTogdm9pZCA9PiB7XG4gICAgICBmaWx0ZXIuY29udHJvbEVsLmVtcHR5KCk7XG4gICAgICB1aS5wcm9qZWN0RmlsdGVyPy4oZmlsdGVyLmNvbnRyb2xFbCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgdmFsdWUsIG9uQ2hhbmdlOiBkcmF3RmlsdGVyIH0pO1xuICAgIH07XG4gICAgZHJhd0ZpbHRlcigndGhpcycpO1xuXG4gICAgLy8gQSBwbHVnaW4ncyBvd24gc2V0dGluZ3MgbmVlZCBubyBjb2RlIGZvciB0aGlzOiB0YWcgdGhlaXIga2V5cyBpbiB0aGUgbWFuaWZlc3QncyBgaGVsZW5pdGUuc2V0dGluZ3NgLlxuICAgIGNvbnN0IHNvcnQgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpXG4gICAgICAuc2V0TmFtZSgnU29ydCBieScpXG4gICAgICAuc2V0RGVzYygnVGhlIGZvbGRlciBpY29uIHNldHMgdGhpcyByb3cgZm9yIG9uZSBwcm9qZWN0IG9ubHkuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKHsgbmFtZTogJ05hbWUnLCBkdWU6ICdEdWUgZGF0ZScgfSkpO1xuICAgIGNvbnN0IGhlcmUgPSB1aS5zZXR0aW5ncy5vbmx5SGVyZT8uKHNvcnQsIHsgcHJvamVjdDogJ0dhcmRlbicsIG9uOiB0cnVlLCBhbGw6ICdOYW1lJywgb25DaGFuZ2U6IChvbikgPT4gaGVyZT8udXBkYXRlKHsgb24sIGFsbDogJ05hbWUnIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJJdGVtcyhwYWdlOiBIVE1MRWxlbWVudCwgb25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBOb3RoaW5nIGVsc2UgcmVkcmF3cyB0aGUgdGFibGU6IGFmdGVyIGEgZGVsZXRlIGl0IHRha2VzIHRoZSBuZXcgcm93cywgYW5kIHRoZSBzdWItcGFnZSBzdGF5cyBvcGVuLlxuICAgIGNvbnN0IHRhYmxlID0gaXRlbVRhYmxlKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLnBsdWdpbi5kYXRhLml0ZW1zLCAoKSA9PiB7XG4gICAgICB0YWJsZS5zZXRSb3dzKHRoaXMucGx1Z2luLmRhdGEuaXRlbXMpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgbW9yZSB0aGFuIG9uZSBwYWdlIGRyYXdzIGZvciBhbiBpdGVtOiBpdHMgdGFibGUsIGl0cyBtZW51IGFuZCBpdHMgZGV0YWlscyBkaWFsb2cuXG5pbXBvcnQgeyB1aSwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuLyoqIGBvblJlbW92ZWRgIHJ1bnMgYWZ0ZXIgYSBkZWxldGUsIGZvciBhIHRhYmxlIHRoYXQgbm90aGluZyBlbHNlIHJlZHJhd3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRhYmxlKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIHJvd3M6IEl0ZW1bXSwgb25SZW1vdmVkPzogKCkgPT4gdm9pZCkge1xuICByZXR1cm4gdWkudGFibGU8SXRlbT4oZWwsIHtcbiAgICBjb2x1bW5zOiBbXG4gICAgICB7IGtleTogJ25hbWUnLCB0aXRsZTogJ05hbWUnLCBjZWxsOiAocikgPT4gci5uYW1lIH0sXG4gICAgICB7IGtleTogJ2tpbmQnLCB0aXRsZTogJ0tpbmQnLCBmaXQ6IHRydWUsIGNlbGw6IChyLCB0ZCkgPT4gdm9pZCB1aS5iYWRnZSh0ZCwgci5raW5kKSB9LFxuICAgICAgeyBrZXk6ICdzdGF0dXMnLCB0aXRsZTogJ1N0YXR1cycsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQodGQsIHN0YXR1c09mKHIpLnRleHQsIHN0YXR1c09mKHIpLnRvbmUpIH0sXG4gICAgXSxcbiAgICByb3dzLFxuICAgIGVtcHR5OiAnTm8gaXRlbXMgeWV0LicsXG4gICAgLy8gYGRlbGV0ZWAgYXNrcyBiZWZvcmUgaXQgcnVucywgbmFtaW5nIHRoZSBpdGVtLlxuICAgIGFjdGlvbnM6IChyLCBjZWxsKSA9PiB2b2lkIHVpLmFjdGlvbihjZWxsLCAnZGVsZXRlJywge1xuICAgICAgYXBwOiBwbHVnaW4uYXBwLCBzdWJqZWN0OiByLm5hbWUsXG4gICAgICBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5yZW1vdmUocik7XG4gICAgICAgIG9uUmVtb3ZlZD8uKCk7XG4gICAgICB9LFxuICAgIH0pLFxuICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1NZW51KHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdPcGVuJywgaWNvbjogJ3BhbmVsLXJpZ2h0LW9wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSkgfSxcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIC4uLlNUQVRVU0VTLm1hcCgocykgPT4gKHsgdGl0bGU6IHMudGV4dCwgY2hlY2tlZDogaXRlbS5zdGF0dXMgPT09IHMuaWQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgcy5pZCkgfSkpLFxuICAgICdzZXBhcmF0b3InLFxuICAgIHtcbiAgICAgIHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0ocGx1Z2luLmFwcCwge1xuICAgICAgICB0aXRsZTogYERlbGV0ZSAke2l0ZW0ubmFtZX1gLCBtZXNzYWdlOiBgRGVsZXRlICR7aXRlbS5uYW1lfT8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBwbHVnaW4ucmVtb3ZlKGl0ZW0pLFxuICAgICAgfSksXG4gICAgfSxcbiAgXTtcbn1cblxuLyoqIEEgZGlhbG9nIHdpdGggdGhlIGNvbnRlbnQgb24gdGhlIGxlZnQgYW5kIGl0cyBwcm9wZXJ0aWVzIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvcGVuSXRlbShwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbTogSXRlbSk6IFByb21pc2U8dW5rbm93bj4ge1xuICBsZXQgbmFtZSA9IGl0ZW0ubmFtZTtcbiAgcmV0dXJuIHVpLmRpYWxvZyhwbHVnaW4uYXBwLCB7XG4gICAgdGl0bGU6ICdFZGl0IGl0ZW0nLFxuICAgIHdpZHRoOiAnd2lkZScsXG4gICAgcmVuZGVyOiAoYm9keSwgY3R4KSA9PiB7XG4gICAgICBjb25zdCB7IG1haW4sIHNpZGUgfSA9IGN0eC5zaWRlUGFuZWwoKTtcbiAgICAgIHVpLnRleHRJbnB1dCh1aS5maWVsZChtYWluLCB7IGxhYmVsOiAnTmFtZScsIGZpbGw6IHRydWUgfSkuY29udHJvbCwgeyB2YWx1ZTogbmFtZSwgb25JbnB1dDogKHYpID0+IChuYW1lID0gdikgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgICAgIHsga2V5OiAnS2luZCcsIHZhbHVlOiBpdGVtLmtpbmQgfSxcbiAgICAgICAgeyBrZXk6ICdTdGF0dXMnLCB2YWx1ZTogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB7IGtleTogJ1Bpbm5lZCcsIHZhbHVlOiBpdGVtLnBpbm5lZCA/ICdZZXMnIDogJ05vJyB9LFxuICAgICAgXSk7XG4gICAgfSxcbiAgICBhY3Rpb25zOiBbe1xuICAgICAgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jIChjdHgpID0+IHtcbiAgICAgICAgaWYgKCFuYW1lLnRyaW0oKSkgdGhyb3cgbmV3IEVycm9yKCdFbnRlciBhIG5hbWUuJyk7XG4gICAgICAgIGl0ZW0ubmFtZSA9IG5hbWUudHJpbSgpO1xuICAgICAgICBhd2FpdCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgICBjdHguY2xvc2UobnVsbCk7XG4gICAgICB9LFxuICAgIH1dLFxuICB9KTtcbn1cbiIsICIvLyBUaGUgXCJEZXNpZ24tc3lzdGVtIHBhcnRzXCIgdGFiOiBhIHBhbmUgaGVhZGVyLCB0YWJzLCBhbmQgb25lIHBhZ2UgcGVyIHRhYi5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBQYW5lV2F0Y2gsIHR5cGUgVGFic0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgZHJhd0JvYXJkLCBkcmF3Qm9hcmRMaXN0IH0gZnJvbSAnLi9wYWdlcy9ib2FyZCc7XG5pbXBvcnQgeyBkcmF3Q2FyZHMgfSBmcm9tICcuL3BhZ2VzL2NhcmRzJztcbmltcG9ydCB7IGRyYXdEaWFsb2dzIH0gZnJvbSAnLi9wYWdlcy9kaWFsb2dzJztcbmltcG9ydCB7IGRyYXdJbnB1dHMgfSBmcm9tICcuL3BhZ2VzL2lucHV0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbXMsIHR5cGUgSXRlbUZpbHRlciB9IGZyb20gJy4vcGFnZXMvaXRlbXMnO1xuaW1wb3J0IHsgZHJhd1N0YXR1cyB9IGZyb20gJy4vcGFnZXMvc3RhdHVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzYW1wbGUtZGVzaWduLXN5c3RlbSc7XG5cbmV4cG9ydCBjb25zdCBQQUdFUyA9IFtcbiAgeyBpZDogJ2l0ZW1zJywgdGV4dDogJ0l0ZW1zJyB9LFxuICB7IGlkOiAnYm9hcmQnLCB0ZXh0OiAnQm9hcmQnIH0sXG4gIHsgaWQ6ICdpbnB1dHMnLCB0ZXh0OiAnSW5wdXRzJyB9LFxuICB7IGlkOiAnc3RhdHVzJywgdGV4dDogJ1N0YXR1cycgfSxcbiAgeyBpZDogJ2NhcmRzJywgdGV4dDogJ0NhcmRzJyB9LFxuICB7IGlkOiAnZGlhbG9ncycsIHRleHQ6ICdEaWFsb2dzJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFnZUlkID0gKHR5cGVvZiBQQUdFUylbbnVtYmVyXVsnaWQnXTtcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHBhZ2U6IFBhZ2VJZCA9ICdpdGVtcyc7XG4gIHByaXZhdGUgdGFiczogVGFic0hhbmRsZTxQYWdlSWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhbGUgPSBmYWxzZTtcbiAgLyoqIEZyZWVzIHdoYXQgdGhlIGRyYXduIHBhZ2UgaG9sZHMuICovXG4gIHByaXZhdGUgbGVhdmVQYWdlID0gKCkgPT4ge307XG4gIC8qKiBLZXB0IGhlcmUgc28gYSByZWRyYXcgYWZ0ZXIgYSBzYXZlIGRvZXMgbm90IGxvc2UgdGhlIHNlYXJjaCBvciB0aGUgbGF5b3V0LiAqL1xuICBwcml2YXRlIGZpbHRlcjogSXRlbUZpbHRlciA9IHsgcXVlcnk6ICcnLCBraW5kOiAnYWxsJywgbGF5b3V0OiAnbGlzdCcgfTtcbiAgLyoqIFdoaWNoIHBhbmUgdGhlIHZpZXcgaXMgaW46IHRoZSBCb2FyZCBwYWdlIGlzIGEgbGlzdCBpbiBhIHNpZGUgcGFuZWwgb3IgYSBuYXJyb3cgcGFuZS4gKi9cbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0Rlc2lnbi1zeXN0ZW0gcGFydHMnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29tcG9uZW50JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMudGFicyA9IHVpLnRhYnM8UGFnZUlkPih0aGlzLmNvbnRlbnRFbCwge1xuICAgICAgdGFiczogUEFHRVMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucGFnZSA9IGlkO1xuICAgICAgICB0aGlzLmRyYXdQYWdlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIC8vIE9ubHkgdGhlIHBhZ2UgdGhhdCBoYXMgYSBzZWNvbmQgZGVzaWduIGlzIHJlZHJhd24sIHNvIHdoYXQgd2FzIHR5cGVkIG9uIGFub3RoZXIgcGFnZSBzdGF5cy5cbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSB0aGlzLmRyYXdQYWdlKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLndhdGNoPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5sZWF2ZVBhZ2UoKSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogQ2FsbGVkIGFmdGVyIHRoZSB0YWIgaXMgbW92ZWQsIGFtb25nIG90aGVyIHJlc2l6ZXMuICovXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoYXQgc2hvd3MgdGhlIHBsdWdpbidzIGRhdGEsIGFmdGVyIGEgZHJhZyBpZiBvbmUgaXMgdW5kZXIgd2F5LiBUaGUgSW5wdXRzIGFuZCBEaWFsb2dzIHBhZ2VzIGhvbGQgd2hhdCB0aGUgdXNlciB0eXBlZCBvciBvcGVuZWQsIHNvIHRoZXkgYXJlIGxlZnQgYWxvbmUuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmcpIHtcbiAgICAgIHRoaXMuc3RhbGUgPSB0cnVlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRyYXdIZWFkZXIoKTtcbiAgICB0aGlzLnRhYnM/LnNldEJhZGdlKCdpdGVtcycsIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKTtcbiAgICAvLyBSaWdodCBhZnRlciBvcGVuaW5nIHRoZXJlIGlzIG5vIHBhZ2UgeWV0LlxuICAgIGNvbnN0IGtlZXBzID0gdGhpcy5wYWdlID09PSAnaW5wdXRzJyB8fCB0aGlzLnBhZ2UgPT09ICdkaWFsb2dzJztcbiAgICBpZiAoIWtlZXBzIHx8ICF0aGlzLnRhYnM/LmVsLm5leHRFbGVtZW50U2libGluZykgdGhpcy5kcmF3UGFnZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBob2xkKGRyYWdnaW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZyA9IGRyYWdnaW5nO1xuICAgIGlmIChkcmFnZ2luZyB8fCAhdGhpcy5zdGFsZSkgcmV0dXJuO1xuICAgIHRoaXMuc3RhbGUgPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmhlYWRlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5oZWFkZXIgPSB1aS5wYW5lSGVhZGVyKHRoaXMuY29udGVudEVsLCBbXG4gICAgICB7IGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgaXRlbScsIGlkOiAnYWRkJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnBsdWdpbi5hZGRJdGVtKCkgfSxcbiAgICAgIC8vIE9uZSBsaW5lIG9yIHR3byBwZXIgcm93LiBUaGUgaGVhZGVyIGlzIHJlYnVpbHQgb24gYSBjaGFuZ2UsIHNvIHRoZSBpY29uIGZvbGxvd3MuXG4gICAgICB1aS5kZW5zaXR5QWN0aW9uKHRoaXMucGx1Z2luLmRhdGEuZGVuc2l0eSwgKGRlbnNpdHkpID0+IHtcbiAgICAgICAgdGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5ID0gZGVuc2l0eTtcbiAgICAgICAgdm9pZCB0aGlzLnBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICB0aGlzLmxlYXZlUGFnZSgpO1xuICAgIHRoaXMubGVhdmVQYWdlID0gKCkgPT4ge307XG4gICAgd2hpbGUgKHRoaXMudGFicz8uZWwubmV4dFNpYmxpbmcpIHRoaXMudGFicy5lbC5uZXh0U2libGluZy5yZW1vdmUoKTtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHVpLnBhbmVDb250ZXh0KGVsKS5jb21wYWN0O1xuICAgIC8vIEEgYm9hcmQgZmlsbHMgaXRzIHBhbmU6IHRoZSBjbGFzcyBnb2VzIG9uIHRoZSBib2FyZCdzIGNvbnRhaW5lciwgYW5kIHRoZSBib2FyZCBpcyBkcmF3biBzdHJhaWdodCBpbnRvIGl0LlxuICAgIGVsLnRvZ2dsZUNsYXNzKCdoZWwtYm9hcmQtcGFnZScsIHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCk7XG4gICAgaWYgKHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCkgcmV0dXJuIGRyYXdCb2FyZChlbCwgdGhpcy5wbHVnaW4sIChkcmFnZ2luZykgPT4gdGhpcy5ob2xkKGRyYWdnaW5nKSk7XG4gICAgY29uc3QgcGFnZSA9IGVsLmNyZWF0ZURpdigpO1xuICAgIC8vIFRoZSBwYWdlJ3MgcGFkZGluZyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gaXRzIGNhcmRzIGFuZCBzdGF0ZXMuXG4gICAgcGFnZS5hZGRDbGFzcygnaGVsLXBhZ2UnKTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSBkcmF3Qm9hcmRMaXN0KHBhZ2UsIHRoaXMucGx1Z2luKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpdGVtcycpIGRyYXdJdGVtcyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5maWx0ZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2lucHV0cycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0lucHV0cyhwYWdlLCB0aGlzLmFwcCk7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc3RhdHVzJykgZHJhd1N0YXR1cyhwYWdlKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdjYXJkcycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0NhcmRzKHBhZ2UpO1xuICAgIGVsc2UgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3RGlhbG9ncyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5jb250YWluZXJFbCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbXMgYXMgYSBib2FyZDogZHJhZyBhIGNhcmQgYmV0d2VlbiBsYW5lcywgb3IgdXNlIGl0cyBtZW51IChkcmFnZ2luZyBoYXMgbm8ga2V5Ym9hcmQgZXF1aXZhbGVudCkuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFRoZSBib2FyZCB3aGVyZSBpdCBkb2VzIG5vdCBmaXQgKGEgc2lkZSBwYW5lbCwgYSBuYXJyb3cgcGFuZSk6IG9uZSBsaW5lIHBlciBpdGVtLCBncm91cGVkIGJ5IGxhbmUuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkTGlzdChlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKTogdm9pZCB7XG4gIHVpLmJ1dHRvbih1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnQm9hcmQnIH0pLCB7IHRleHQ6ICdBZGQgaXRlbScsIGljb246ICdwbHVzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogaXRlbS5uYW1lLCBtZXRhOiBpdGVtLmtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSwgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSB9KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIGBob2xkYCBzdG9wcyByZWRyYXdzIHdoaWxlIGEgY2FyZCBpcyBkcmFnZ2VkOiBhIHJlZHJhdyB3b3VsZCB0YWtlIHRoZSBjYXJkIGF3YXkuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvbGQ6IChkcmFnZ2luZzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBib2FyZCA9IHVpLmJvYXJkKGVsLCB7XG4gICAgbGFiZWw6ICdJdGVtcycsXG4gICAgb25EcmFnU3RhcnQ6ICgpID0+IGhvbGQodHJ1ZSksXG4gICAgb25EcmFnRW5kOiAoKSA9PiBob2xkKGZhbHNlKSxcbiAgICBvbkRyb3A6IChpZCwgbGFuZSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IHN0YXR1cyA9IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGxhbmUpO1xuICAgICAgaWYgKHN0YXR1cykgdm9pZCBwbHVnaW4ubW92ZShpZCwgc3RhdHVzLmlkLCBpbmRleCk7XG4gICAgfSxcbiAgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGxhbmUgPSBib2FyZC5sYW5lKHsgaWQ6IHN0YXR1cy5pZCwgbGFiZWw6IHN0YXR1cy50ZXh0LCB0aXRsZTogc3RhdHVzLnRleHQsIG9uVGl0bGVDbGljazogKCkgPT4gdWkubm90aWNlKGAke2l0ZW1zLmxlbmd0aH0gaW4gJHtzdGF0dXMudGV4dH1gKSB9KTtcbiAgICB1aS5iYWRnZShsYW5lLmhlYWQsIFN0cmluZyhpdGVtcy5sZW5ndGgpLCBzdGF0dXMudG9uZSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUobGFuZS5saXN0LCAnTm8gaXRlbXMnLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgY2FyZCA9IGxhbmUuY2FyZCh7XG4gICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICBsYWJlbDogaXRlbS5uYW1lLFxuICAgICAgICBvbk9wZW46ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgY2hlY2s6IHsgY2hlY2tlZDogc3RhdHVzLmlkID09PSAnZG9uZScsIGxhYmVsOiBgRG9uZTogJHtpdGVtLm5hbWV9YCwgb25Ub2dnbGU6IChkb25lKSA9PiB2b2lkIHBsdWdpbi5tb3ZlKGl0ZW0uaWQsIGRvbmUgPyAnZG9uZScgOiAndG9kbycsIDApIH0sXG4gICAgICB9KTtcbiAgICAgIGNhcmQuY29udGVudC5zZXRUZXh0KGl0ZW0ubmFtZSk7XG4gICAgICB1aS5tb3JlQnV0dG9uKGNhcmQuYWN0aW9ucywgKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSk7XG4gICAgICB1aS5iYWRnZShjYXJkLm1ldGEsIGl0ZW0ua2luZCk7XG4gICAgICBpZiAoaXRlbS5waW5uZWQpIHVpLmNoaXAoY2FyZC5tZXRhLCAnUGlubmVkJywgeyB0b25lOiAnYWNjZW50JyB9KTtcbiAgICB9XG4gICAgaWYgKHN0YXR1cy5pZCA9PT0gJ3RvZG8nKSB1aS5idXR0b24obGFuZS5mb290ZXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAnbGluaycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgZ3JvdXAgY29udGVudDogY2FyZHMsIGRpc2Nsb3N1cmUgY2FyZHMsIGtleS12YWx1ZSBsaXN0cywgY29kZSBibG9ja3MsIGNoYW5nZWQgbGluZXMsIGNvbW1lbnQgdGhyZWFkcywgYW5kIHRoZSBwYXJ0cyBmb3Jcbi8vIGNvbGxlY3Rpb25zIHdpdGggYXJ0d29yayBhbmQgZmlndXJlcyAobWVkaWEgY2FyZHMsIHJhdGluZ3MsIHN0YXQgdGlsZXMsIGhlYWRpbmdzLCBhIG1vbnRoIGdyaWQpLCBhbmQgdGhlIHBhcnRzIHRoYXRcbi8vIGNoYW5nZSB0aGUgbGF5b3V0IGFzIHRoZSBwYW5lbCBpcyByZXNpemVkLlxuaW1wb3J0IHsgdWksIHR5cGUgRHJhd2VySGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlOiB0aGUgbGF5b3V0cyB3YXRjaGluZyBpdHMgd2lkdGguICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NhcmRzKGVsOiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBjYXJkID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCcpLCB7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gIHVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XG4gIHVpLmJ1dHRvbihjYXJkLmZvb3RlciwgeyB0ZXh0OiAnT3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdPcGVuZWQgUmVhZGluZyBsaXN0JykgfSk7XG5cbiAgY29uc3Qgd2FybmluZyA9IHVpLmNhcmQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBuZWVkcyBhdHRlbnRpb24nKSwgeyB0aXRsZTogJ1doaWNoIGZvbGRlcj8nLCBpY29uOiAnY2lyY2xlLWhlbHAnLCB0b25lOiAnd2FybmluZycsIGF0dGVudGlvbjogdHJ1ZSB9KTtcbiAgdWkuY2hvaWNlTGlzdCh3YXJuaW5nLmJvZHksIHtcbiAgICBsYWJlbDogJ0ZvbGRlcicsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlcycsIHRleHQ6ICdOb3RlcycsIGtleTogJzEnIH0sIHsgdmFsdWU6ICdhcmNoaXZlJywgdGV4dDogJ0FyY2hpdmUnLCBrZXk6ICcyJyB9XSxcbiAgICBvbkNoYW5nZTogKHYpID0+IHZvaWQgdWkubm90aWNlKGBQaWNrZWQgJHt2fWApLFxuICB9KTtcblxuICAvLyBXaXRob3V0IGBvblRvZ2dsZWAgYSBkaXNjbG9zdXJlIGNhcmQgb3BlbnMgYW5kIGNsb3NlcyBpdHNlbGYuXG4gIGNvbnN0IG1vcmUgPSB1aS5kaXNjbG9zdXJlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEaXNjbG9zdXJlJyksIHsgdGl0bGU6ICdBYm91dCB0aGlzIGxpc3QnLCBzdW1tYXJ5OiAnTm90ZXMgYW5kIGxpbmtzJywgb3BlbjogdHJ1ZSB9KTtcbiAgdWkuYmFkZ2UobW9yZS5sZWFkLCAnMScsICdhY2NlbnQnKTtcbiAgdWkua2V5VmFsdWUobW9yZS5ib2R5LCBbXG4gICAgeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9LFxuICAgIHsga2V5OiAnS2luZHMnLCB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSwgaXNOZXc6IChrKSA9PiBrID09PSAnbGluaycgfSxcbiAgICB7IGtleTogJ1NlY3JldHMnLCB2YWx1ZTogW10sIGVtcHR5OiAnTm9uZScgfSxcbiAgXSk7XG5cbiAgLy8gQSB0YWJsZSBvZiBjb250ZW50czogYSBwYW5lbCB0aGF0IGZvbGRzIGZyb20gaXRzIGhlYWQgYmVzaWRlIGEgd2lkZSBwYWdlLCB0aWNrcyBiZXNpZGUgYSBuYXJyb3cgb25lLlxuICBjb25zdCBjb250ZW50cyA9IHVpLnRvYyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnVGFibGUgb2YgY29udGVudHMnKSwge1xuICAgIGl0ZW1zOiBbeyBpZDogJ2NhcmQnLCB0ZXh0OiAnQ2FyZCcgfSwgeyBpZDogJ2Rpc2Nsb3N1cmUnLCB0ZXh0OiAnRGlzY2xvc3VyZScsIGxldmVsOiAyIH0sIHsgaWQ6ICdjb2RlJywgdGV4dDogJ0NvZGUgYmxvY2snIH1dLFxuICAgIGFjdGl2ZTogJ2NhcmQnLFxuICAgIG9uU2VsZWN0OiAoaWQpID0+IGNvbnRlbnRzLnNldEFjdGl2ZShpZCksXG4gIH0pO1xuXG4gIGRyYXdQZWVrKGVsKTtcblxuICB1aS5jb2RlQmxvY2sodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvZGUgYmxvY2snKSwgXCJjb25zdCBjYXJkID0gdWkuY2FyZChlbCwgeyB0aXRsZTogJ1JlYWRpbmcgbGlzdCcsIGljb246ICdmaWxlLXRleHQnIH0pO1xcbnVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XCIsIHsgbGFiZWw6ICdDYXJkIGNvZGUnIH0pO1xuXG4gIHVpLmRpZmYodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NoYW5nZWQgbGluZXMnKSwgW1xuICAgIHsga2luZDogJ2dhcCcsIGNvdW50OiA0IH0sXG4gICAgeyBraW5kOiAnc2FtZScsIHRleHQ6ICcjIyBSZWFkaW5nIGxpc3QnIH0sXG4gICAgeyBraW5kOiAncmVtb3ZlZCcsIHRleHQ6ICdUd28gbm90ZXMgdG8gcmVhZC4nIH0sXG4gICAgeyBraW5kOiAnYWRkZWQnLCB0ZXh0OiAnVGhyZWUgbm90ZXMgdG8gcmVhZC4nIH0sXG4gIF0sIHtcbiAgICBsYWJlbDogJ0NoYW5nZXMgdG8gdGhlIHJlYWRpbmcgbGlzdCcsXG4gICAgbGluZUFjdGlvbjogeyBpY29uOiAnY29weScsIGxhYmVsOiAnQ29weSB0aGlzIGxpbmUnLCBvbkNsaWNrOiAoYXQpID0+IHZvaWQgbmF2aWdhdG9yLmNsaXBib2FyZC53cml0ZVRleHQoYXQubGluZS50ZXh0KSB9LFxuICAgIG9uTGluZTogKGF0KSA9PiB7IGlmIChhdC5saW5lLmtpbmQgPT09ICdhZGRlZCcpIHVpLnRocmVhZFRleHQoYXQudW5kZXIoKSwgJ0EgcGxhY2UgdW5kZXIgYSBsaW5lLCBmb3IgYSByZW1hcmsuJyk7IH0sXG4gIH0pO1xuXG4gIGNvbnN0IGhlYWRpbmcgPSB1aS5zZWN0aW9uSGVhZGluZyhlbCwgeyB0aXRsZTogJ0NvbGxlY3Rpb24nLCBleHRyYTogJzMgaXRlbXMnLCBsZXZlbDogMyB9KTtcbiAgdWkuYnV0dG9uKGhlYWRpbmcuYWN0aW9ucywgeyB0ZXh0OiAnUmVmcmVzaCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdVcCB0byBkYXRlJykgfSk7XG4gIHVpLnN0YXRUaWxlcyhlbCwgW3sgdmFsdWU6ICczJywgbGFiZWw6ICdJdGVtcycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCczIGl0ZW1zJykgfSwgeyB2YWx1ZTogJzEnLCBsYWJlbDogJ1VucmVhZCcgfV0pO1xuICBjb25zdCBncmlkID0gdWkubWVkaWFHcmlkKGVsLCB7IG1pbldpZHRoOiAxMjAgfSk7XG4gIGZvciAoY29uc3QgdGl0bGUgb2YgWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXSkge1xuICAgIGNvbnN0IGl0ZW0gPSB1aS5tZWRpYUNhcmQoZ3JpZCwgeyBhcnQ6IHsgdGl0bGUgfSwgdGl0bGUgfSk7XG4gICAgdWkucmF0aW5nKGl0ZW0uYm9keSwgeyB2YWx1ZTogNCB9KTtcbiAgICB1aS5maWd1cmVzKGl0ZW0uYm9keSwgW3sgdGV4dDogJzEyJywgbGFiZWw6ICdOb3RlcycsIGljb246ICdmaWxlLXRleHQnIH1dKTtcbiAgICB1aS5idXR0b24oaXRlbS5mb290ZXIsIHsgdGV4dDogJ09wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7dGl0bGV9YCkgfSk7XG4gIH1cbiAgdWkuYXJ0d29yayh1aS5tZWRpYUdyaWQoZWwsIHsgbGF5b3V0OiAnc3RyaXAnLCBtaW5XaWR0aDogODAgfSksIHsgdGl0bGU6ICdObyBjb3ZlcicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdObyBjb3ZlciB5ZXQnKSB9KTtcbiAgdWkubW9udGhHcmlkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb250aCcpLCB7IG1vbnRoOiBuZXcgRGF0ZSgpLCBldmVudHM6IChkYXkpID0+IChkYXkuZW5kc1dpdGgoJy0xNScpID8gW3sgdGl0bGU6ICdSZXZpZXcnLCBsZWFkOiAnOTowMCcgfV0gOiBbXSkgfSk7XG4gIC8vIE9uZSBudW1iZXIgYSBkYXksIHdpdGggYSBkYXkgcGlja2VkOiBhIGNvdW50IHRvIGNsaWNrIHRocm91Z2ggdG8gYSBsaXN0LlxuICBjb25zdCBjb3VudGVkID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01vbnRoIG9mIGNvdW50cycpO1xuICB1aS5tb250aEdyaWQoY291bnRlZCwgeyBtb250aDogbmV3IERhdGUoKSwgb25lTGluZTogdHJ1ZSwgbWF4OiAxLCBwaWNrZWQ6IGAke25ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCA3KX0tMTZgLCBldmVudHM6IChkYXkpID0+ICgvLSgwMnwwOXwxNikkLy50ZXN0KGRheSkgPyBbeyB0aXRsZTogJzQnLCB0b29sdGlwOiAnNCBmaW5pc2hlZCcgfV0gOiBbXSkgfSk7XG5cbiAgY29uc3QgdGFsayA9IHVpLnRocmVhZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnVGhyZWFkJykpO1xuICB0YWxrLmV2ZW50KCdOb3YgMjYsIDk6MDAgQU0gXHUwMEI3IEl0ZW0gYWRkZWQnKTtcbiAgY29uc3QgYXNrZWQgPSB0YWxrLmVudHJ5KCk7XG4gIHVpLnRocmVhZFRleHQodWkuY2FyZChhc2tlZC5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ0FkYScsIGljb246ICd1c2VyJyB9KS5ib2R5LCAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jyk7XG4gIGNvbnN0IGFuc3dlciA9IGFza2VkLnJlcGxpZXMoKS5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYW5zd2VyLmVsLCB7IGNvbXBhY3Q6IHRydWUsIHRpdGxlOiAnWW91JywgaWNvbjogJ3VzZXInLCB0b25lOiAnYWNjZW50JyB9KS5ib2R5LCAnTm90IHlldC5cXG5BZnRlciB0aGUgcmV2aWV3LicpO1xuXG4gIGNvbnN0IGNoYXQgPSB1aS5jaGF0KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGF0JykpO1xuICBjaGF0LnN5c3RlbSgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IHF1ZXN0aW9uID0gY2hhdC5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInLCBtZXRhOiAnOTowMiBBTScgfSk7XG4gIHVpLnRocmVhZFRleHQocXVlc3Rpb24uYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICB1aS50aHJlYWRUZXh0KGNoYXQubWVzc2FnZSh7IHNpZGU6ICdlbmQnLCBtZXRhOiAnOTowNSBBTScgfSkuYm9keSwgJ05vdCB5ZXQuJyk7XG5cbiAgLy8gQW4gYWRkcmVzcyBiYXI6IGEgbG9jYXRpb24gYXQgcmVzdCwgYSBib3ggd2l0aCBncm91cGVkIHJlc3VsdHMgb25jZSBjbGlja2VkLlxuICBjb25zdCBzaGVsZk5hbWVzID0gWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnXTtcbiAgY29uc3QgYmFyID0gdWkub21uaWJveCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQWRkcmVzcyBiYXInKSwge1xuICAgIGljb246ICdmaWxlLXRleHQnLFxuICAgIG9uUXVlcnk6IChxKSA9PiBiYXIuc2V0UmVzdWx0cyhbeyB0aXRsZTogJ1NoZWx2ZXMnLCByb3dzOiBzaGVsZk5hbWVzLmZpbHRlcigobikgPT4gbi50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEudG9Mb3dlckNhc2UoKSkpLm1hcCgodGl0bGUpID0+ICh7IHRpdGxlLCBpY29uOiAnZmlsZS10ZXh0JyB9KSkgfV0pLFxuICAgIG9uQ2hvb3NlOiAocm93KSA9PiB2b2lkIHVpLm5vdGljZShgT3BlbmVkICR7cm93LnRpdGxlfWApLFxuICB9KTtcbiAgYmFyLmxvY2F0aW9uRWwuc2V0VGV4dCgnUmVhZGluZyBsaXN0Jyk7XG5cbiAgLy8gUm93cyBpbiBhIG5hcnJvdyBwYW5lLCBhIHRhYmxlIHdoZXJlIHRoZXJlIGlzIHJvb206IGRyYXduIGFnYWluIGFzIHRoZSBwYW5lbCBpcyByZXNpemVkIGFjcm9zcyBhIHdpZHRoLlxuICBjb25zdCBzaGVsdmVzID0gW3sgbmFtZTogJ1JlYWRpbmcgbGlzdCcsIG5vdGVzOiAnMTInIH0sIHsgbmFtZTogJ0lkZWFzJywgbm90ZXM6ICc0JyB9XTtcbiAgY29uc3QgbGF5b3V0ID0gdWkucmVzcG9uc2l2ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUmVzcG9uc2l2ZSBsYXlvdXQnKSwge1xuICAgIHJlbmRlcjogKGFyZWEsIGZvcm1hdCkgPT4ge1xuICAgICAgaWYgKGZvcm1hdCA9PT0gJ25hcnJvdycpIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KGFyZWEsIHsgdGl0bGU6IHMubmFtZSwgbWV0YTogcy5ub3RlcyB9KTtcbiAgICAgIGVsc2UgdWkudGFibGUoYXJlYSwgeyBjb2x1bW5zOiBbeyBrZXk6ICduYW1lJywgdGl0bGU6ICdTaGVsZicsIGNlbGw6IChzKSA9PiBzLm5hbWUgfSwgeyBrZXk6ICdub3RlcycsIHRpdGxlOiAnTm90ZXMnLCBjZWxsOiAocykgPT4gcy5ub3RlcyB9XSwgcm93czogc2hlbHZlcyB9KTtcbiAgICB9LFxuICB9KTtcbiAgLy8gQ2FyZHMgc2lkZSBieSBzaWRlIHRoYXQgcmUtd3JhcCBieSB0aGVtc2VsdmVzLlxuICBjb25zdCB3cmFwcGluZyA9IHVpLmNvbHVtbkdyaWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvbHVtbiBncmlkJyksIHsgbWluOiAyMDAgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5jYXJkKHdyYXBwaW5nLCB7IHRpdGxlOiBzLm5hbWUsIGNvbXBhY3Q6IHRydWUgfSk7XG4gIC8vIEEgbGlzdCBhbmQgdGhlIHNoZWxmIGl0IG9wZW5zOiBzaWRlIGJ5IHNpZGUsIG9yIG9uZSBhdCBhIHRpbWUgd2l0aCBCYWNrIHdoZW4gdGhlIHBhbmUgaXMgbmFycm93LlxuICBjb25zdCBtZCA9IHVpLm1hc3RlckRldGFpbCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTGlzdCBhbmQgaXRlbScpLCB7IG9uQmFjazogKCkgPT4gbWQuc2V0T3BlbihmYWxzZSkgfSk7XG4gIGZvciAoY29uc3QgcyBvZiBzaGVsdmVzKSB1aS5saXN0Um93KG1kLm1hc3RlciwgeyB0aXRsZTogcy5uYW1lLCBvbkNsaWNrOiAoKSA9PiB7IG1kLmRldGFpbC5zZXRUZXh0KHMubmFtZSk7IG1kLnNldE9wZW4odHJ1ZSk7IH0gfSk7XG4gIC8vIE9uZSB0aGluZyBmcm9tIHRoZSBwYWdlLCBhdCBpdHMgcmlnaHQgZWRnZS4gQSBwbHVnaW4gcGFzc2VzIGl0cyB2aWV3IGFzIGBwYWdlYCwgYW5kIGNsb3NlcyBpdCB3aGVuIHRoZSBwYWdlIGdvZXMuXG4gIGxldCBkcmF3ZXI6IERyYXdlckhhbmRsZSB8IG51bGwgPSBudWxsO1xuICBjb25zdCBjbG9zZURyYXdlciA9ICgpID0+IHtcbiAgICBkcmF3ZXI/LmRlc3Ryb3koKTtcbiAgICBkcmF3ZXIgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcGVuZXIgPSB1aS5idXR0b24odWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0RyYXdlcicpLCB7XG4gICAgdGV4dDogJ0Fib3V0IHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IGNsb3NlID0gKCkgPT4ge1xuICAgICAgICBjbG9zZURyYXdlcigpO1xuICAgICAgICBvcGVuZXIuZWwuZm9jdXMoKTtcbiAgICAgIH07XG4gICAgICBkcmF3ZXIgPSB1aS5kcmF3ZXIoeyBsYWJlbDogJ1JlYWRpbmcgbGlzdCcsIHBhZ2U6IGVsLnBhcmVudEVsZW1lbnQhLCBvbkNsb3NlOiBjbG9zZSB9KTtcbiAgICAgIGRyYXdlci5oZWFkLmNyZWF0ZURpdih7IHRleHQ6ICdSZWFkaW5nIGxpc3QnIH0pO1xuICAgICAgdWkuYnV0dG9uKGRyYXdlci5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Nsb3NlJywgb25DbGljazogY2xvc2UgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShkcmF3ZXIuYm9keSwgW3sga2V5OiAnRm9sZGVyJywgdmFsdWU6ICdOb3Rlcy9MaXN0cycgfV0pO1xuICAgIH0sXG4gIH0pO1xuICAvLyBUaGUgc2FtZSB3YXRjaCBvbiBhbiBlbGVtZW50IG9mIHlvdXIgb3duLCB0byBjaGFuZ2Ugc29tZXRoaW5nIHdpdGhvdXQgcmVkcmF3aW5nIGl0LlxuICBjb25zdCBzdGF0dXMgPSB1aS5zdGF0dXNUZXh0KGVsLCBgRm9ybWF0OiAke2xheW91dC5mb3JtYXR9YCk7XG4gIGNvbnN0IHdhdGNoID0gdWkud2F0Y2hGb3JtYXQobGF5b3V0LmVsLCAoZm9ybWF0KSA9PiBzdGF0dXMuc2V0VGV4dChgRm9ybWF0OiAke2Zvcm1hdH1gKSk7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgbGF5b3V0LnN0b3AoKTtcbiAgICBtZC5zdG9wKCk7XG4gICAgY2xvc2VEcmF3ZXIoKTtcbiAgICB3YXRjaC5zdG9wKCk7XG4gIH07XG59XG5cbi8qKiBBIGNhcmQgdGhhdCBsaXN0cyB0d28gb2YgaXRzIGZpdmUgbm90ZXM6IGEgcmVzdCBvZiB0aGUgcG9pbnRlciwgb3IgaXRzIGxhc3QgbGluZSwgZ3Jvd3MgaXQgdG8gYWxsIG9mIHRoZW0uICovXG5mdW5jdGlvbiBkcmF3UGVlayhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgLy8gQSBwYXJ0IG5ld2VyIHRoYW4gdGhlIGFwcCBpdCBydW5zIGluIGlzIG5vdCB0aGVyZTogbGVhdmUgaXRzIHNlY3Rpb24gb3V0IHJhdGhlciB0aGFuIGJyZWFrIHRoZSBwYWdlLlxuICBpZiAoIXVpLnBlZWspIHJldHVybjtcbiAgY29uc3Qgbm90ZXMgPSBbJ1JlYWRpbmcgbGlzdCcsICdJZGVhcycsICdQYWNraW5nIGZvciB0aGUgdHJpcCcsICdRdWVzdGlvbnMgZm9yIEFkYScsICdSZWNpcGVzIHRvIHRyeSddO1xuICBjb25zdCBkcmF3ID0gKHBhcmVudDogSFRNTEVsZW1lbnQsIGNvdW50OiBudW1iZXIpID0+IHtcbiAgICBjb25zdCBjYXJkID0gdWkuY2FyZChwYXJlbnQsIHsgdGl0bGU6ICdQaW5uZWQgbm90ZXMnLCBjb21wYWN0OiB0cnVlIH0pO1xuICAgIGZvciAoY29uc3QgdGl0bGUgb2Ygbm90ZXMuc2xpY2UoMCwgY291bnQpKSB1aS5saXN0Um93KGNhcmQuYm9keSwgeyB0aXRsZSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gICAgcmV0dXJuIGNhcmQ7XG4gIH07XG4gIGNvbnN0IGNhcmQgPSBkcmF3KHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYXJkIHRoYXQgZ3Jvd3MnKSwgMik7XG4gIGNvbnN0IG1vcmUgPSB1aS5idXR0b24oY2FyZC5ib2R5LCB7IHRleHQ6IGArJHtub3Rlcy5sZW5ndGggLSAyfSBtb3JlYCwgdmFyaWFudDogJ2xpbmsnIH0pO1xuICB1aS5wZWVrKGNhcmQuZWwsIHsgbGFiZWw6ICdBbGwgcGlubmVkIG5vdGVzJywgZHJhdzogKHBhcmVudCkgPT4gdm9pZCBkcmF3KHBhcmVudCwgbm90ZXMubGVuZ3RoKSwgdHJpZ2dlcnM6IFttb3JlLmVsXSB9KTtcbn1cbiIsICIvLyBFdmVyeXRoaW5nIHRoYXQgb3BlbnMgb3ZlciB0aGUgcGFnZTogbW9kYWxzLCBwb3BvdmVycywgbWVudXMgYW5kIG5vdGljZXMsIGFuZCB0aGUgc3RhbmRhcmQgYWN0aW9ucy5cbmltcG9ydCB7IHVpLCB0eXBlIEFjdGlvbklkLCB0eXBlIE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IGRyYXdGbG9hdGluZyB9IGZyb20gJy4vZmxvYXRpbmcnO1xuXG4vKiogYGhvc3RgIGlzIHdoYXQgdGhlIGZsb2F0aW5nIGJ1dHRvbiBzaXRzIG92ZXIuIFJldHVybnMgd2hhdCByZW1vdmVzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdEaWFsb2dzKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHsgYXBwIH0gPSBwbHVnaW47XG5cbiAgY29uc3QgbW9kYWxzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9kYWxzJyksIHsgbGFiZWw6ICdNb2RhbHMnIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0NvbmZpcm0nLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuY29uZmlybShhcHAsIHsgdGl0bGU6ICdEaXNjYXJkIGNoYW5nZXMnLCBtZXNzYWdlOiAnRGlzY2FyZCB0aGUgY2hhbmdlcyB0byB0aGlzIGl0ZW0/JywgYWN0aW9uOiAnRGlzY2FyZCcsIGRhbmdlcjogdHJ1ZSB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHsgdGV4dDogJ1Byb21wdCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkucHJvbXB0KGFwcCwgeyB0aXRsZTogJ1JlbmFtZSBpdGVtJywgbGFiZWw6ICdOYW1lJywgdmFsdWU6ICdSZWFkaW5nIGxpc3QnLCBhY3Rpb246ICdSZW5hbWUnIH0pIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0Nob29zZScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5jaG9vc2UoYXBwLCB7XG4gICAgICB0aXRsZTogJ1BpY2sgYSB0ZW1wbGF0ZScsXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2JsYW5rJywgdGV4dDogJ0JsYW5rJywgZGV0YWlsOiAnQW4gZW1wdHkgbm90ZScsIGljb246ICdmaWxlJyB9LCB7IHZhbHVlOiAnZGFpbHknLCB0ZXh0OiAnRGFpbHkgbm90ZScsIGRldGFpbDogJ0hlYWRpbmdzIGZvciB0aGUgZGF5JywgaWNvbjogJ2NhbGVuZGFyJyB9XSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRm9ybScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5mb3JtKGFwcCwge1xuICAgICAgdGl0bGU6ICdJbXBvcnQgaXRlbXMnLCBhY3Rpb246ICdJbXBvcnQnLCBtZXNzYWdlOiAnQ29waWVzIHRoZSBpdGVtcyBmcm9tIGEgZm9sZGVyIGludG8gdGhpcyBsaXN0LicsXG4gICAgICBmaWVsZHM6IFtcbiAgICAgICAgeyBpZDogJ3BhdGgnLCBraW5kOiAndGV4dCcsIGxhYmVsOiAnRm9sZGVyJywgcGxhY2Vob2xkZXI6ICdOb3Rlcy9MaXN0cycgfSxcbiAgICAgICAgeyBpZDogJ2tpbmQnLCBraW5kOiAnc2VsZWN0JywgbGFiZWw6ICdLaW5kJywgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlJywgbGFiZWw6ICdOb3RlJyB9LCB7IHZhbHVlOiAnbGluaycsIGxhYmVsOiAnTGluaycgfV0gfSxcbiAgICAgICAgeyBpZDogJ3doZW4nLCBraW5kOiAnY2hvaWNlJywgbGFiZWw6ICdXaGVuJywgdmFsdWU6ICdub3cnLCBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdycsIGxhYmVsOiAnTm93JyB9LCB7IHZhbHVlOiAnbGF0ZXInLCBsYWJlbDogJ1RvbmlnaHQnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwYXJ0cycsIGtpbmQ6ICdtdWx0aScsIGxhYmVsOiAnSW5jbHVkZScsIHZhbHVlOiBbJ3RhZ3MnXSwgb3B0aW9uczogW3sgdmFsdWU6ICd0YWdzJywgbGFiZWw6ICdUYWdzJyB9LCB7IHZhbHVlOiAnbGlua3MnLCBsYWJlbDogJ0xpbmtzJyB9XSB9LFxuICAgICAgICB7IGlkOiAnb3BlbicsIGtpbmQ6ICdjaGVja2JveCcsIGxhYmVsOiAnT3BlbiB3aGVuIGRvbmUnLCB2YWx1ZTogdHJ1ZSB9LFxuICAgICAgXSxcbiAgICB9KSxcbiAgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnRGlhbG9nJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmRpYWxvZyhhcHAsIHtcbiAgICAgIHRpdGxlOiAnRXhwb3J0IGl0ZW1zJywgaWNvbjogJ2Rvd25sb2FkJyxcbiAgICAgIHJlbmRlcjogKGJvZHkpID0+IHZvaWQgdWkua2V5VmFsdWUoYm9keSwgW3sga2V5OiAnSXRlbXMnLCB2YWx1ZTogU3RyaW5nKHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCkgfSwgeyBrZXk6ICdGb3JtYXQnLCB2YWx1ZTogJ01hcmtkb3duJyB9XSksXG4gICAgICBhY3Rpb25zOiBbeyB0ZXh0OiAnRXhwb3J0JywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoY3R4KSA9PiBjdHguY2xvc2UoJ2V4cG9ydGVkJykgfV0sXG4gICAgfSksXG4gIH0pO1xuXG4gIGNvbnN0IGl0ZW1zID0gKCk6IE1lbnVJdGVtU3BlY1tdID0+IFtcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZW5hbWUnKSB9LFxuICAgIHsgdGl0bGU6ICdQaW5uZWQnLCBjaGVja2VkOiB0cnVlLCBvbkNsaWNrOiAoKSA9PiB7fSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIHsgdGl0bGU6ICdEZWxldGUnLCBpY29uOiAndHJhc2gtMicsIGRhbmdlcjogdHJ1ZSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0RlbGV0ZScpIH0sXG4gIF07XG4gIGNvbnN0IGZsb2F0aW5nID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnUG9wb3ZlcnMgYW5kIG1lbnVzJyksIHsgbGFiZWw6ICdQb3BvdmVycyBhbmQgbWVudXMnIH0pO1xuICBjb25zdCBhbmNob3IgPSB1aS5idXR0b24oZmxvYXRpbmcsIHtcbiAgICB0ZXh0OiAnUG9wb3ZlcicsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgcG9wID0gdWkucG9wb3ZlcihhbmNob3IuZWwsIHsgdGl0bGU6ICdRdWljayBub3RlJywgaWNvbjogJ21lc3NhZ2UtY2lyY2xlJywgcXVvdGU6ICdUaGUgdGV4dCBpdCBpcyBhYm91dC4nIH0pO1xuICAgICAgdWkudGV4dElucHV0KHBvcC5ib2R5LCB7IHBsYWNlaG9sZGVyOiAnQWRkIGEgbm90ZScsIGxhYmVsOiAnTm90ZScgfSk7XG4gICAgICB1aS5idXR0b24ocG9wLmZvb3RlciwgeyB0ZXh0OiAnU2F2ZScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gcG9wLmNsb3NlKCkgfSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIFVuZGVyIHRoZSBidXR0b24sIG5vdCBhdCB0aGUgcG9pbnRlcjogYSBidXR0b24gcHJlc3NlZCBmcm9tIHRoZSBrZXlib2FyZCBoYXMgbm8gcG9pbnRlciBwb3NpdGlvbi5cbiAgY29uc3Qgb3BlbmVyID0gdWkuYnV0dG9uKGZsb2F0aW5nLCB7XG4gICAgdGV4dDogJ01lbnUnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IHsgbGVmdCwgYm90dG9tIH0gPSBvcGVuZXIuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICB1aS5tZW51KGl0ZW1zKCksIHsgeDogbGVmdCwgeTogYm90dG9tIH0sIHsgZG9jOiBvcGVuZXIuZWwub3duZXJEb2N1bWVudCB9KTtcbiAgICB9LFxuICB9KTtcbiAgdWkubWVudUJ1dHRvbihmbG9hdGluZywgeyB0ZXh0OiAnQWRkIHRvXHUyMDI2JywgaXRlbXMgfSk7XG4gIHVpLm1vcmVCdXR0b24oZmxvYXRpbmcsIGl0ZW1zKTtcbiAgdWkuc3BsaXRCdXR0b24oZmxvYXRpbmcsIHsgdGV4dDogJ1NoYXJlJywgbGFiZWw6ICdNb3JlIHdheXMgdG8gc2hhcmUnLCBpdGVtczogaXRlbXMoKSwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1NoYXJlZCcpIH0pO1xuXG4gIGNvbnN0IG5vdGljZXMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdOb3RpY2VzJyksIHsgbGFiZWw6ICdOb3RpY2VzJyB9KTtcbiAgZm9yIChjb25zdCBraW5kIG9mIFsnaW5mbycsICdzdWNjZXNzJywgJ2Vycm9yJ10gYXMgY29uc3QpIHtcbiAgICB1aS5idXR0b24obm90aWNlcywgeyB0ZXh0OiBraW5kLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZShgVGhpcyBpcyBhICR7a2luZH0gbm90aWNlLmAsIHsga2luZCB9KSB9KTtcbiAgfVxuICB1aS5idXR0b24obm90aWNlcywge1xuICAgIHRleHQ6ICdXaXRoIGFuIGFjdGlvbicsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJzIgaXRlbXMgbmVlZCByZXZpZXcuJywgeyBhY3Rpb246IHsgdGV4dDogJ1JldmlldycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdSZXZpZXdpbmcuJykgfSB9KSxcbiAgfSk7XG5cbiAgY29uc3QgbGVhdmUgPSBkcmF3RmxvYXRpbmcoZWwsIHBsdWdpbiwgaG9zdCk7XG5cbiAgLy8gQSBzdGFuZGFyZCBhY3Rpb24gaGFzIGl0cyBpY29uLCBsYWJlbCBhbmQgbG9vayBhbHJlYWR5LiBgZGVsZXRlYCBhbmQgYHJlbW92ZWAgYXNrIGZpcnN0LlxuICBjb25zdCBhY3Rpb25zID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnU3RhbmRhcmQgYWN0aW9ucycpLCB7IGxhYmVsOiAnU3RhbmRhcmQgYWN0aW9ucycgfSk7XG4gIGZvciAoY29uc3QgaWQgb2YgT2JqZWN0LmtleXModWkuU1RBTkRBUkRfQUNUSU9OUykgYXMgQWN0aW9uSWRbXSkge1xuICAgIHVpLmFjdGlvbihhY3Rpb25zLCBpZCwgeyBhcHAsIHN1YmplY3Q6ICdFeGFtcGxlJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UodWkuU1RBTkRBUkRfQUNUSU9OU1tpZF0ubGFiZWwpIH0pO1xuICB9XG4gIHJldHVybiBsZWF2ZTtcbn1cbiIsICIvLyB1aS5mbG9hdGluZ0J1dHRvbjogYSB0YWIgb24gdGhlIGJvdHRvbSBlZGdlIG9mIHRoZSB2aWV3LCB3aXRoIGEgc21hbGwgY29udmVyc2F0aW9uIGluIGl0cyBwYW5lbC4gdWkuZmxvYXRpbmdCb3g6IGEgbm90ZVxuLy8gd3JpdHRlbiBiZXNpZGUgdGhlIHBhZ2UsIG1pbmltaXplZCB0byBhIHRhYiBvZiBpdHMgb3duLlxuaW1wb3J0IHsgdWksIHR5cGUgRmxvYXRpbmdCb3hIYW5kbGUsIHR5cGUgRmxvYXRpbmdQZWVrIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG4vKiogUHV0cyB0aGUgdGFiIG92ZXIgYGhvc3RgIGFuZCBpdHMgY29udHJvbHMgaW4gYGVsYC4gUmV0dXJucyB3aGF0IHJlbW92ZXMgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0Zsb2F0aW5nKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIC8vIEEgcGFydCBuZXdlciB0aGFuIHRoZSBhcHAgaXQgcnVucyBpbiBpcyBub3QgdGhlcmU6IGxlYXZlIGl0cyBzZWN0aW9uIG91dCByYXRoZXIgdGhhbiBicmVhayB0aGUgcGFnZS5cbiAgaWYgKCF1aS5mbG9hdGluZ0J1dHRvbikgcmV0dXJuICgpID0+IHt9O1xuICBsZXQgcGVlazogRmxvYXRpbmdQZWVrIHwgbnVsbCA9IG51bGw7XG4gIGNvbnN0IGNsb3NlUGVlayA9ICgpID0+IHtcbiAgICBwZWVrPy5jbG9zZSgpO1xuICAgIHBlZWsgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcmIgPSB1aS5mbG9hdGluZ0J1dHRvbihob3N0LCB7XG4gICAgc3RhdGU6IHsgcmVwbHk6IHRydWUgfSxcbiAgICBzaXplOiBwbHVnaW4uZGF0YS5wYW5lbFNpemUsXG4gICAgb25SZXNpemU6IChzaXplKSA9PiB7XG4gICAgICBwbHVnaW4uZGF0YS5wYW5lbFNpemUgPSBzaXplO1xuICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgIH0sXG4gICAgYXQ6IHBsdWdpbi5kYXRhLnRhYkF0LFxuICAgIG9uTW92ZTogKGF0KSA9PiB7XG4gICAgICBwbHVnaW4uZGF0YS50YWJBdCA9IGF0O1xuICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgIH0sXG4gICAgLy8gT3BlbmluZyBpdCByZWFkcyB0aGUgcmVwbHkuXG4gICAgb25Ub2dnbGU6IChvcGVuKSA9PiB7XG4gICAgICBpZiAoIW9wZW4pIHJldHVybjtcbiAgICAgIGNsb3NlUGVlaygpO1xuICAgICAgb3JiLnNldFN0YXRlKHt9KTtcbiAgICB9LFxuICB9KTtcbiAgb3JiLnBhbmVsLnRpdGxlKHsgdGV4dDogJ1JlYWRpbmcgbGlzdCcsIHRvbmU6ICdhY2NlbnQnLCBzdGF0dXNMYWJlbDogJ09wZW4nIH0pO1xuICBjb25zdCB0YWxrID0gdWkuY2hhdChvcmIucGFuZWwuYm9keSk7XG4gIGNvbnN0IHNheSA9ICh0ZXh0OiBzdHJpbmcpID0+IHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgc2lkZTogJ2VuZCcgfSkuYm9keSwgdGV4dCk7XG4gIHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInIH0pLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkuYnV0dG9uKG9yYi5wYW5lbC5hY3Rpb25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2NoZWNrJywgbGFiZWw6ICdNYXJrIGFzIGRvbmUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnRG9uZScpIH0pO1xuICB1aS5jb21wb3NlcihvcmIucGFuZWwuZm9vdCwgeyBsYXlvdXQ6ICdjYXJkJywgc3VibWl0SWNvbjogJ2Fycm93LXVwJywgcGxhY2Vob2xkZXI6ICdSZXBseVx1MjAyNicsIG9uU3VibWl0OiAodGV4dCkgPT4gdm9pZCBzYXkodGV4dCkgfSk7XG5cbiAgY29uc3QgY29udHJvbHMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdGbG9hdGluZyBidXR0b24nKSwgeyBsYWJlbDogJ0Zsb2F0aW5nIGJ1dHRvbicgfSk7XG4gIHVpLmJ1dHRvbihjb250cm9scywge1xuICAgIHRleHQ6ICdQZWVrJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBvcmIuc2V0T3BlbihmYWxzZSk7XG4gICAgICBjb25zdCBzaG93biA9IG9yYi5wZWVrKHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCB0b25lOiAnYWNjZW50Jywgc3RhdHVzTGFiZWw6ICdPcGVuJywgdGV4dDogJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycsIG9uQ2xpY2s6ICgpID0+IG9yYi5zZXRPcGVuKHRydWUpIH0pO1xuICAgICAgcGVlayA9IHNob3duO1xuICAgICAgdWkuYnV0dG9uKHNob3duLmhlYWQsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAneCcsIGxhYmVsOiAnRGlzbWlzcycsIG9uQ2xpY2s6IGNsb3NlUGVlayB9KTtcbiAgICAgIHVpLmJ1dHRvbihzaG93bi5waWNrcywge1xuICAgICAgICB0ZXh0OiAnTm90IHlldCcsXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgICBzYXkoJ05vdCB5ZXQuJyk7XG4gICAgICAgICAgb3JiLnNldE9wZW4odHJ1ZSk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9LFxuICB9KTtcbiAgbGV0IGJveDogRmxvYXRpbmdCb3hIYW5kbGUgfCBudWxsID0gbnVsbDtcbiAgaWYgKHVpLmZsb2F0aW5nQm94KVxuICAgIHVpLmJ1dHRvbihjb250cm9scywge1xuICAgICAgdGV4dDogJ0Zsb2F0aW5nIGJveCcsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIC8vIE9uZSBhdCBhIHRpbWU6IHRoZSBidXR0b24gYnJpbmdzIGJhY2sgdGhlIG9uZSB0aGF0IGlzIHRoZXJlLlxuICAgICAgICBpZiAoYm94KSByZXR1cm4gYm94LnJlc3RvcmUoKTtcbiAgICAgICAgYm94ID0gdWkuZmxvYXRpbmdCb3goaG9zdCwgeyB0aXRsZTogJ05ldyBub3RlJywgaWNvbjogJ25vdGVib29rLXBlbicsIG9uQ2xvc2U6ICgpID0+IChib3ggPSBudWxsKSB9KTtcbiAgICAgICAgdWkuY29tcG9zZXIoYm94LmJvZHksIHsgbGF5b3V0OiAnY2FyZCcsIHN1Ym1pdEljb246ICdhcnJvdy11cCcsIHBsYWNlaG9sZGVyOiAnV3JpdGUgd2hpbGUgeW91IGxvb2sgYXQgdGhlIHBhZ2UnLCBvblN1Ym1pdDogKCkgPT4gYm94Py5jbG9zZSgpIH0pO1xuICAgICAgICBib3gucmVzdG9yZSgpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgcmV0dXJuICgpID0+IHtcbiAgICBib3g/LmNsb3NlKCk7XG4gICAgb3JiLmRlc3Ryb3koKTtcbiAgfTtcbn1cbiIsICIvLyBCdXR0b25zIGFuZCBmb3JtIGNvbnRyb2xzLiBgdWkuc2V0dGluZ3Muc2VjdGlvbmAgaXMgYSBoZWFkaW5nIGFuZCBpdHMgY29udGFpbmVyLCBpbiBhIHZpZXcgYXMgaW4gYSBzZXR0aW5ncyB0YWIuXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlJ3MgZWRpdG9yLCBmb3Igd2hlbiB0aGUgcGFnZSBpcyBkcmF3biBvdmVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJbnB1dHMoZWw6IEhUTUxFbGVtZW50LCBhcHA6IEFwcCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBidXR0b25zID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQnV0dG9ucycpLCB7IGxhYmVsOiAnQnV0dG9uIHZhcmlhbnRzJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0RlZmF1bHQnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnUHJpbWFyeScsIHZhcmlhbnQ6ICdwcmltYXJ5JyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0RhbmdlcicsIHZhcmlhbnQ6ICdkYW5nZXInIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnTGluaycsIHZhcmlhbnQ6ICdsaW5rJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnc2V0dGluZ3MnLCBsYWJlbDogJ0NvbmZpZ3VyZScgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdQcmVzc2VkJywgcHJlc3NlZDogdHJ1ZSB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0Rpc2FibGVkJywgZGlzYWJsZWQ6IHRydWUgfSk7XG5cbiAgY29uc3QgZmllbGRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0ZpZWxkcycpO1xuICAvLyBBIGZpZWxkIG5hbWVzIGl0cyBjb250cm9sIGFuZCBzaG93cyBpdHMgaGludCBhbmQgZXJyb3IuXG4gIGNvbnN0IG5hbWUgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdOYW1lJywgaGludDogJ1Nob3duIGluIHRoZSBsaXN0cy4nLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQobmFtZS5jb250cm9sLCB7IHZhbHVlOiAnUmVhZGluZyBsaXN0Jywgb25JbnB1dDogKHYpID0+IG5hbWUuc2V0RXJyb3Iodi50cmltKCkgPyBudWxsIDogJ0VudGVyIGEgbmFtZS4nKSB9KTtcbiAgY29uc3Qga2V5ID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnQVBJIGtleScsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChrZXkuY29udHJvbCwgeyBzZWNyZXQ6IHRydWUsIHBsYWNlaG9sZGVyOiAnUGFzdGUgdGhlIGtleScgfSk7XG4gIGNvbnN0IG5vdGUgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdEZXNjcmlwdGlvbicsIGZpbGw6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChub3RlLmNvbnRyb2wsIHsgbXVsdGlsaW5lOiB0cnVlLCByb3dzOiAzLCBwbGFjZWhvbGRlcjogJ1doYXQgdGhlIGl0ZW0gaXMgZm9yJyB9KTtcbiAgdWkudGV4dElucHV0KHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0R1ZScsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IHR5cGU6ICdkYXRlJywgdmFsdWU6ICcyMDI2LTAzLTA1JyB9KTtcbiAgdWkudGV4dElucHV0KHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0JpbGxpbmcgbW9udGgnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyB0eXBlOiAnbW9udGgnLCB2YWx1ZTogJzIwMjYtMDMnIH0pO1xuICBjb25zdCBpbnZhbGlkID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnTGltaXQnLCBpbmxpbmU6IHRydWUgfSk7XG4gIHVpLnRleHRJbnB1dChpbnZhbGlkLmNvbnRyb2wsIHsgdHlwZTogJ251bWJlcicsIHZhbHVlOiAnMCcgfSk7XG4gIGludmFsaWQuc2V0RXJyb3IoJ0VudGVyIGEgbnVtYmVyIGFib3ZlIDAuJyk7XG4gIGNvbnN0IGtpbmQgPSB1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdLaW5kJywgaW5saW5lOiB0cnVlIH0pO1xuICB1aS5kcm9wZG93bihraW5kLmNvbnRyb2wsIHsgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGUnIH0sIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmsnIH1dLCB2YWx1ZTogJ25vdGUnIH0pO1xuXG4gIGNvbnN0IHN3aXRjaGVzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1N3aXRjaGVzIGFuZCBzbGlkZXJzJyk7XG4gIGNvbnN0IHRvZ2dsZXMgPSB1aS50b29sYmFyKHN3aXRjaGVzLCB7IGxhYmVsOiAnU3dpdGNoZXMnIH0pO1xuICB1aS50b2dnbGUodG9nZ2xlcywgeyB2YWx1ZTogdHJ1ZSwgbGFiZWw6ICdTaG93IGZpbmlzaGVkIGl0ZW1zJyB9KTtcbiAgdWkudG9nZ2xlKHRvZ2dsZXMsIHsgdmFsdWU6IGZhbHNlLCBsYWJlbDogJ1N5bmMgaXRlbXMnLCBkaXNhYmxlZDogdHJ1ZSB9KTtcbiAgdWkuc2xpZGVyKHVpLmZpZWxkKHN3aXRjaGVzLCB7IGxhYmVsOiAnSXRlbXMgcGVyIHBhZ2UnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyBtaW46IDEwLCBtYXg6IDUwLCBzdGVwOiA1LCB2YWx1ZTogMjUsIGxhYmVsOiAnSXRlbXMgcGVyIHBhZ2UnLCBvbkNoYW5nZTogKCkgPT4ge30gfSk7XG5cbiAgY29uc3QgbGlzdHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTGlzdHMgdG8gcGljayBmcm9tJyk7XG4gIHVpLmNoZWNrTGlzdCh1aS5maWVsZChsaXN0cywgeyBsYWJlbDogJ1Nob3cga2luZHMnLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbXG4gICAgICB7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlcycsIGRldGFpbDogJ01hcmtkb3duIGZpbGVzIGluIHRoaXMgcHJvamVjdCcgfSxcbiAgICAgIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmtzJyB9LFxuICAgICAgeyB2YWx1ZTogJ2ZpbGUnLCB0ZXh0OiAnRmlsZXMnLCBkZXRhaWw6ICdOb3Qgc3VwcG9ydGVkIHlldCcsIGRpc2FibGVkOiB0cnVlIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSxcbiAgfSk7XG4gIHVpLmNob2ljZUxpc3QodWkuZmllbGQobGlzdHMsIHsgbGFiZWw6ICdPcGVuIGl0ZW1zIGluJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgaW5kaWNhdG9yOiAncmFkaW8nLFxuICAgIG9wdGlvbnM6IFtcbiAgICAgIHsgdmFsdWU6ICd0YWInLCB0ZXh0OiAnQSBuZXcgdGFiJywgZGV0YWlsOiAnS2VlcHMgdGhpcyB2aWV3IG9wZW4nLCBpY29uOiAncGx1cy1zcXVhcmUnLCB0YWc6ICdEZWZhdWx0Jywga2V5OiAnMScgfSxcbiAgICAgIHsgdmFsdWU6ICdzcGxpdCcsIHRleHQ6ICdBIHNwbGl0JywgaWNvbjogJ2NvbHVtbnMtMicsIGtleTogJzInIH0sXG4gICAgICB7IHZhbHVlOiAnd2luZG93JywgdGV4dDogJ0EgbmV3IHdpbmRvdycsIGljb246ICdhcHAtd2luZG93Jywga2V5OiAnMycsIGRpc2FibGVkOiB0cnVlIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogJ3RhYicsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcblxuICBjb25zdCBncmlkcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdJY29uIGFuZCBjb2xvdXIgZ3JpZHMnKTtcbiAgdWkucGlja2VyR3JpZCh1aS5maWVsZChncmlkcywgeyBsYWJlbDogJ0ljb24nLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbJ2ZvbGRlcicsICdzdGFyJywgJ2Jvb2snLCAnbXVzaWMnLCAnY29kZSddLm1hcCgobmFtZSkgPT4gKHsgdmFsdWU6IG5hbWUsIGxhYmVsOiBuYW1lLCBpY29uOiBuYW1lIH0pKSxcbiAgICB2YWx1ZTogJ2ZvbGRlcicsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcbiAgdWkucGlja2VyR3JpZCh1aS5maWVsZChncmlkcywgeyBsYWJlbDogJ0NvbG91cicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFsncmVkJywgJ29yYW5nZScsICdncmVlbicsICdibHVlJywgJ3B1cnBsZSddLm1hcCgobmFtZSkgPT4gKHsgdmFsdWU6IG5hbWUsIGxhYmVsOiBuYW1lLCBjb2xvcjogYHZhcigtLWNvbG9yLSR7bmFtZX0pYCB9KSksXG4gICAgdmFsdWU6ICdibHVlJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuXG4gIGNvbnN0IGNvbXBvc2UgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ29tcG9zZXInKTtcbiAgdWkuY29tcG9zZXIoY29tcG9zZSwge1xuICAgIHBsYWNlaG9sZGVyOiAnQWRkIGEgY29tbWVudCcsIGhpbnQ6ICdFbnRlciBzZW5kcywgU2hpZnQrRW50ZXIgc3RhcnRzIGEgbmV3IGxpbmUuJyxcbiAgICBvbkF0dGFjaDogKCkgPT4gW3sgbmFtZTogJ25vdGVzLm1kJyB9XSxcbiAgICBvblN1Ym1pdDogKHRleHQpID0+IHZvaWQgdWkubm90aWNlKGBTZW50OiAke3RleHR9YCksXG4gIH0pO1xuXG4gIC8vIE1hcmtkb3duIHRoYXQgaXMgbm90IGEgZmlsZSBpcyB3cml0dGVuIGluIHRoZSBhcHAncyBvd24gZWRpdG9yLCBub3QgaW4gYSB0ZXh0IGJveC5cbiAgY29uc3QgbWFya2Rvd24gPSB1aS5maWVsZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTWFya2Rvd24nKSwgeyBsYWJlbDogJ05vdGVzJywgaGludDogJ01hcmtkb3duIHdvcmtzLicsIGZpbGw6IHRydWUgfSk7XG4gIGNvbnN0IG5vdGVzID0gdWkubWFya2Rvd25GaWVsZChhcHAsIG1hcmtkb3duLmNvbnRyb2wsIHsgdmFsdWU6ICdSZWFkIHRoZSAqKmZpcnN0KiogY2hhcHRlci5cXG5cXG4tIFsgXSB0YWtlIG5vdGVzJywgcm93czogMyB9KTtcbiAgcmV0dXJuICgpID0+IG5vdGVzLmRlc3Ryb3koKTtcbn1cbiIsICIvLyBBIHRvb2xiYXIgb3ZlciB0aGUgaXRlbXMsIHNob3duIGFzIGdyb3VwZWQgbGlzdCByb3dzIG9yIGFzIGEgdGFibGUuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTLCBzdGF0dXNPZiwgdHlwZSBJdGVtIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgaXRlbVRhYmxlLCBvcGVuSXRlbSB9IGZyb20gJy4uL2l0ZW0tcGFydHMnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW1GaWx0ZXIge1xuICBxdWVyeTogc3RyaW5nO1xuICBraW5kOiBzdHJpbmc7XG4gIGxheW91dDogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0l0ZW1zKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGZpbHRlcjogSXRlbUZpbHRlcik6IHZvaWQge1xuICBjb25zdCBiYXIgPSB1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnSXRlbSBmaWx0ZXJzJyB9KTtcbiAgdWkuc2VhcmNoSW5wdXQoYmFyLCB7XG4gICAgcGxhY2Vob2xkZXI6ICdTZWFyY2ggaXRlbXMnLCB2YWx1ZTogZmlsdGVyLnF1ZXJ5LFxuICAgIG9uU2VhcmNoOiAocSkgPT4ge1xuICAgICAgZmlsdGVyLnF1ZXJ5ID0gcTtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgdWkuZHJvcGRvd24oYmFyLCB7XG4gICAgbGFiZWw6ICdLaW5kJywgY29tcGFjdDogdHJ1ZSwgdmFsdWU6IGZpbHRlci5raW5kLFxuICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnYWxsJywgdGV4dDogJ0FsbCBraW5kcycgfSwgeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZXMnIH0sIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmtzJyB9XSxcbiAgICBvbkNoYW5nZTogKGtpbmQpID0+IHtcbiAgICAgIGZpbHRlci5raW5kID0ga2luZDtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgdWkuc2VnbWVudGVkKGJhciwge1xuICAgIGxhYmVsOiAnVmlldzonLCB2YWx1ZTogZmlsdGVyLmxheW91dCxcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2xpc3QnLCB0ZXh0OiAnTGlzdCcgfSwgeyB2YWx1ZTogJ3RhYmxlJywgdGV4dDogJ1RhYmxlJyB9XSxcbiAgICBvbkNoYW5nZTogKGxheW91dCkgPT4ge1xuICAgICAgZmlsdGVyLmxheW91dCA9IGxheW91dDtcbiAgICAgIGRyYXcoKTtcbiAgICB9LFxuICB9KTtcbiAgLy8gYGhlbC10b29sYmFyLWVuZGAgcHVzaGVzIGEgYnV0dG9uIHRvIHRoZSBmYXIgZW5kIG9mIGEgdG9vbGJhci5cbiAgdWkuYnV0dG9uKGJhciwgeyB0ZXh0OiAnQWRkIGl0ZW0nLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KS5lbC5jbGFzc0xpc3QuYWRkKCdoZWwtdG9vbGJhci1lbmQnKTtcblxuICBjb25zdCBsaXN0ID0gZWwuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSAoKTogdm9pZCA9PiB7XG4gICAgbGlzdC5lbXB0eSgpO1xuICAgIGNvbnN0IHEgPSBmaWx0ZXIucXVlcnkudG9Mb3dlckNhc2UoKTtcbiAgICBjb25zdCBpdGVtcyA9IHBsdWdpbi5kYXRhLml0ZW1zLmZpbHRlcigoaSkgPT4gaS5uYW1lLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMocSkgJiYgKGZpbHRlci5raW5kID09PSAnYWxsJyB8fCBpLmtpbmQgPT09IGZpbHRlci5raW5kKSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUobGlzdCwgcGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoID8gJ05vIGl0ZW1zIG1hdGNoLicgOiAnTm8gaXRlbXMgeWV0LicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoZmlsdGVyLmxheW91dCA9PT0gJ3RhYmxlJykgaXRlbVRhYmxlKGxpc3QsIHBsdWdpbiwgaXRlbXMpO1xuICAgIGVsc2UgZHJhd0dyb3VwcyhsaXN0LCBwbHVnaW4sIGl0ZW1zKTtcbiAgfTtcbiAgZHJhdygpO1xufVxuXG5mdW5jdGlvbiBkcmF3R3JvdXBzKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGl0ZW1zOiBJdGVtW10pOiB2b2lkIHtcbiAgY29uc3QgZGV0YWlsZWQgPSBwbHVnaW4uZGF0YS5kZW5zaXR5ID09PSAnZGV0YWlsZWQnO1xuICBmb3IgKGNvbnN0IHN0YXR1cyBvZiBTVEFUVVNFUykge1xuICAgIGNvbnN0IHJvd3MgPSBpdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGlmICghcm93cy5sZW5ndGgpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IHJvd3MubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiByb3dzKSB7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgICAgdGl0bGU6IGl0ZW0ubmFtZSxcbiAgICAgICAgZG90OiB7IHRvbmU6IHN0YXR1c09mKGl0ZW0pLnRvbmUsIGxhYmVsOiBzdGF0dXNPZihpdGVtKS50ZXh0IH0sXG4gICAgICAgIHRhZzogaXRlbS5waW5uZWQgPyAnUGlubmVkJyA6IHVuZGVmaW5lZCxcbiAgICAgICAgbWV0YTogaXRlbS5raW5kLFxuICAgICAgICAvLyBUaGUgZGV0YWlsZWQgZGVuc2l0eSBhZGRzIGEgc2Vjb25kIGxpbmUgYW5kIGEgbGluZSBvZiBjaGlwcy5cbiAgICAgICAgc3ViOiBkZXRhaWxlZCA/IGAke3N0YXR1c09mKGl0ZW0pLnRleHR9IFx1MDBCNyBhZGRlZCBmcm9tIHRoZSBzYW1wbGVgIDogdW5kZWZpbmVkLFxuICAgICAgICBjaGlwczogZGV0YWlsZWQgJiYgaXRlbS5waW5uZWQgPyBbeyB0ZXh0OiAncGlubmVkJywgdG9uZTogJ2FjY2VudCcgfSwgaXRlbS5raW5kXSA6IHVuZGVmaW5lZCxcbiAgICAgICAgYWN0aW9uczogW3sgaWNvbjogJ3BlbmNpbCcsIGxhYmVsOiAnUmVuYW1lJywgaWQ6ICdyZW5hbWUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5yZW5hbWUoaXRlbSkgfV0sXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgdGVsbCB0aGUgdXNlciBob3cgdGhpbmdzIHN0YW5kOiBtZXNzYWdlcywgbGFiZWxzLCByZWFkaW5ncywgYW5kIHdoYXQgdG8gc2hvdyB3aXRoIG5vdGhpbmcgdG8gc2hvdy5cbmltcG9ydCB7IHVpLCB0eXBlIFRvbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb3VudCB9IGZyb20gJy4uL2RhdGEnO1xuXG5jb25zdCBUT05FUzogVG9uZVtdID0gWydkZWZhdWx0JywgJ2FjY2VudCcsICdzdWNjZXNzJywgJ3dhcm5pbmcnLCAnZGFuZ2VyJ107XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3U3RhdHVzKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICB1aS5oZXJvKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdIZXJvJyksIHtcbiAgICB0aXRsZTogJ1BsYW4geW91ciBnYXJkZW4nLFxuICAgIGxlYWQ6ICdCZWRzLCBzZWVkcyBhbmQgYSBjYWxlbmRhciwgZnJvbSB5b3VyIG5vdGVzLicsXG4gICAgYWN0aW9uczogW3sgdGV4dDogJ0dldCBzdGFydGVkJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnR2V0IHN0YXJ0ZWQnKSB9LCB7IHRleHQ6ICdTZWUgcHJpY2luZycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdTZWUgcHJpY2luZycpIH1dLFxuICB9KTtcblxuICBjb25zdCBjYWxsb3V0cyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYWxsb3V0cycpO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdpbmZvJywgdGV4dDogJ0l0ZW1zIGFyZSBzYXZlZCBpbiB0aGlzIHByb2plY3QuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnYWNjZW50JywgdGV4dDogJzIgaXRlbXMgYXJlIHdhaXRpbmcgZm9yIHlvdS4nLCBhY3Rpb246IHsgdGV4dDogJ1JldmlldycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdOb3RoaW5nIHRvIHJldmlldy4nKSB9IH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdzdWNjZXNzJywgdGV4dDogJ0V2ZXJ5dGhpbmcgaXMgdXAgdG8gZGF0ZS4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICd3YXJuaW5nJywgdGV4dDogJ1RoaXMgbGluayBoYXMgbm90IGJlZW4gY2hlY2tlZCBmb3IgYSBtb250aC4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdkYW5nZXInLCB0ZXh0OiAnQ291bGQgbm90IHJlYWNoIHRoZSBzZXJ2ZXIuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnYWNjZW50Jywgc29saWQ6IHRydWUsIHRleHQ6ICdBbiBhZ2VudCBpcyB3YWl0aW5nIG9uIHlvdS4nIH0pO1xuXG4gIC8vIEEgc2V0dGluZ3Mgcm93J3MgY29udHJvbCBhcmVhIGxheXMgc21hbGwgdGhpbmdzIG91dCBzaWRlIGJ5IHNpZGUuIChgdWkudG9vbGJhcmAgaXMgZm9yIGNvbnRyb2xzLilcbiAgY29uc3QgbGFiZWxzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0JhZGdlcywgZG90cywgY291bnRzLCBjaGlwcywgYXZhdGFycyBhbmQgc3dhdGNoZXMnKTtcbiAgY29uc3Qgcm93ID0gKG5hbWU6IHN0cmluZykgPT4gbmV3IHVpLnNldHRpbmdzLnJvdyhsYWJlbHMpLnNldE5hbWUobmFtZSkuY29udHJvbEVsO1xuICB1aS5zZXR0aW5ncy50aXAobmV3IHVpLnNldHRpbmdzLnJvdyhsYWJlbHMpLnNldE5hbWUoJ1JvdyB3aXRoIGEgdGlwJykuc2V0RGVzYygnT25seSB0aGUgc2hvcnQgbGluZSBzaG93cy4nKS5uYW1lRWwsICdMb25nIGRldGFpbCBnb2VzIGluIHRoaXMgaW5mbyBpY29uLicpO1xuICBjb25zdCBiYWRnZXMgPSByb3coJ0JhZGdlcycpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLmJhZGdlKGJhZGdlcywgdG9uZSwgdG9uZSk7XG4gIGNvbnN0IGRvdHMgPSByb3coJ1N0YXR1cyBkb3RzJyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuc3RhdHVzRG90KGRvdHMsIHRvbmUsIHRvbmUpO1xuICB1aS5zdGF0dXNEb3QoZG90cywgJ3dhcm5pbmcnLCAnV2FpdGluZyBmb3IgeW91JywgeyBwdWxzZTogdHJ1ZSB9KTtcbiAgY29uc3Qgd29yZHMgPSByb3coJ1N0YXR1cyB0ZXh0Jyk7XG4gIGZvciAoY29uc3QgdG9uZSBvZiBUT05FUykgdWkuc3RhdHVzVGV4dCh3b3JkcywgdG9uZSwgdG9uZSk7XG4gIGNvbnN0IGNvdW50cyA9IHJvdygnQ291bnRzJyk7XG4gIHVpLmNvdW50QmFkZ2UoY291bnRzLCAzLCB7IGxhYmVsOiAndW5yZWFkJyB9KTtcbiAgdWkuY291bnRCYWRnZShjb3VudHMsIDEyLCB7IGxhYmVsOiAnd2FpdGluZycsIHRvbmU6ICdkYW5nZXInLCBpY29uOiAnY2lyY2xlLWhlbHAnIH0pO1xuICBjb25zdCBjaGlwcyA9IHJvdygnQ2hpcHMnKTtcbiAgdWkuY2hpcChjaGlwcywgJ3Byb2plY3QnKTtcbiAgdWkuY2hpcChjaGlwcywgJ2RyYWZ0JywgeyB0b25lOiAnYWNjZW50Jywgb25SZW1vdmU6ICgpID0+IHt9IH0pO1xuICB1aS5jaGlwKGNoaXBzLCAnYnJva2VuJywgeyB0b25lOiAnZGFuZ2VyJyB9KTtcbiAgY29uc3QgcGVvcGxlID0gcm93KCdBdmF0YXJzJyk7XG4gIGZvciAoY29uc3Qgc2l6ZSBvZiBbJ3NtYWxsJywgJ21lZGl1bScsICdsYXJnZSddIGFzIGNvbnN0KSB1aS5hdmF0YXIocGVvcGxlLCB7IHRleHQ6ICdBZGEgTG92ZWxhY2UnLCBzaXplIH0pO1xuICB1aS5hdmF0YXIocGVvcGxlLCB7IHRleHQ6ICcrMycgfSk7XG4gIGNvbnN0IHZhbHVlcyA9IHJvdygnU3dhdGNoZXMnKTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnY29sb3InLCB2YWx1ZTogJ3ZhcigtLWludGVyYWN0aXZlLWFjY2VudCknLCBsYWJlbDogJy0taW50ZXJhY3RpdmUtYWNjZW50JyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAncmFkaXVzJywgdmFsdWU6ICd2YXIoLS1yYWRpdXMtbSknLCBsYWJlbDogJy0tcmFkaXVzLW0nIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdzaGFkb3cnLCB2YWx1ZTogJ3ZhcigtLXNoYWRvdy1zKScsIGxhYmVsOiAnLS1zaGFkb3ctcycgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3NpemUnLCB2YWx1ZTogJ3ZhcigtLXNpemUtNC02KScsIGxhYmVsOiAnLS1zaXplLTQtNicgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ2ZvbnQtZmFtaWx5JywgdmFsdWU6ICd2YXIoLS1mb250LW1vbm9zcGFjZSknLCBsYWJlbDogJy0tZm9udC1tb25vc3BhY2UnIH0pO1xuXG4gIGNvbnN0IHJlYWRpbmdzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01ldGVycycpO1xuICBjb25zdCBpbmxpbmUgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJlYWRpbmdzKS5zZXROYW1lKCdJbmxpbmUnKS5jb250cm9sRWw7XG4gIHVpLm1ldGVyKGlubGluZSwgeyBsYWJlbDogJ1N0b3JhZ2UnLCB2YWx1ZTogMzAsIHRleHQ6ICczMCUnLCB0b25lOiAnc3VjY2VzcycgfSk7XG4gIHVpLm1ldGVyKGlubGluZSwgeyBsYWJlbDogJ1F1b3RhJywgdmFsdWU6IDc1LCB0ZXh0OiAnNzUlJywgdG9uZTogJ3dhcm5pbmcnIH0pO1xuICB1aS5tZXRlcihyZWFkaW5ncywgeyBsYXlvdXQ6ICdzdGFja2VkJywgbGFiZWw6ICdNb250aGx5IGJ1ZGdldCcsIHZhbHVlOiA5NiwgdGV4dDogJyQ0OCBvZiAkNTAnLCBzdWI6ICdyZXNldHMgaW4gMyBkYXlzJywgdG9uZTogJ2RhbmdlcicgfSk7XG5cbiAgY29uc3QgYWRkZWQgPSBbMiwgNSwgMywgMCwgNiwgOCwgNCwgNywgMSwgOV0ubWFwKCh2YWx1ZSwgaSkgPT4gKHsgZGF5OiBgTm92ICR7aSArIDEyfWAsIHZhbHVlIH0pKTtcbiAgY29uc3QgY2hhcnQgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQmFyIGNoYXJ0Jyk7XG4gIHVpLmJhckNoYXJ0KGNoYXJ0LCB7XG4gICAgbGFiZWw6ICdJdGVtcyBhZGRlZCBwZXIgZGF5JyxcbiAgICBidWNrZXRzOiBhZGRlZC5tYXAoKHsgZGF5LCB2YWx1ZSB9KSA9PiAoeyBrZXk6IGRheSwgdmFsdWUsIHRpdGxlOiBgJHtkYXl9OiAke2NvdW50KHZhbHVlLCAnaXRlbScpfWAgfSkpLFxuICB9KTtcbiAgLy8gQSBjaGFydCBpcyByZWFkIGFzIG9uZSBpbWFnZTogcHV0IHRoZSBmaWd1cmVzIHRoYXQgbWF0dGVyIGluIHRleHQgYmVzaWRlIGl0LlxuICBjb25zdCBtb3N0ID0gYWRkZWQucmVkdWNlKChhLCBiKSA9PiAoYi52YWx1ZSA+IGEudmFsdWUgPyBiIDogYSkpO1xuICBjb25zdCB0b3RhbCA9IGFkZGVkLnJlZHVjZSgoc3VtLCBkKSA9PiBzdW0gKyBkLnZhbHVlLCAwKTtcbiAgdWkuc3RhdHVzVGV4dChjaGFydCwgYCR7Y291bnQodG90YWwsICdpdGVtJyl9IGFkZGVkOyB0aGUgbW9zdCwgJHttb3N0LnZhbHVlfSwgb24gJHttb3N0LmRheX0uYCk7XG5cbiAgY29uc3Qgd2FpdGluZyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdMb2FkaW5nJyk7XG4gIHVpLmxvYWRpbmdTdGF0ZSh3YWl0aW5nLCAnTG9hZGluZyBpdGVtc1x1MjAyNicpO1xuICB1aS5sb2FkaW5nU3RhdGUod2FpdGluZywgJ0ltcG9ydGluZycsIHsgcHJvZ3Jlc3M6IDAuNCB9KTtcbiAgLy8gQSB2aWV3IHRoYXQgcmVkcmF3cyB3aGlsZSBpdCB3YWl0cyBrZWVwcyBvbmUgbGluZSwgc28gdGhlIGRlbGF5IGJlZm9yZSBpdCBzaG93cyBpcyBub3Qgc3RhcnRlZCBhZ2Fpbi5cbiAgdWkubG9hZGluZ0xpbmUoKS5kcmF3KHdhaXRpbmcsICdSZWFkaW5nIGl0ZW1zXHUyMDI2Jyk7XG5cbiAgdWkuZW1wdHlTdGF0ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRW1wdHkgc3RhdGUnKSwgJ05vIGl0ZW1zIHlldC4nKTtcbiAgdWkuZXJyb3JTdGF0ZSh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRXJyb3Igc3RhdGUnKSwgJ0NvdWxkIG5vdCBsb2FkIHRoZSBpdGVtcy4nLCAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVHJ5aW5nIGFnYWluLicpKTtcbiAgY29uc3Qgc21hbGwgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSW5saW5lIHN0YXRlcywgZm9yIGEgc2V0dGluZ3MgbGlzdCcpO1xuICB1aS5lbXB0eVN0YXRlKHNtYWxsLCAnTm8gYWNjb3VudHMgeWV0LicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gIHVpLmVycm9yU3RhdGUoc21hbGwsICdDb3VsZCBub3QgY29ubmVjdC4nLCAoKSA9PiB7fSwgeyB2YXJpYW50OiAnaW5saW5lJywgcmV0cnlMYWJlbDogJ1JlY29ubmVjdCcgfSk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFHQSxJQUFBQSxtQkFBdUI7QUFHdkIsSUFBQUMsb0JBQTBDOzs7QUNrQm5DLElBQU0sV0FBbUY7QUFBQSxFQUM5RixFQUFFLElBQUksUUFBUSxNQUFNLFNBQVMsTUFBTSxVQUFVO0FBQUEsRUFDN0MsRUFBRSxJQUFJLFNBQVMsTUFBTSxTQUFTLE1BQU0sU0FBUztBQUFBLEVBQzdDLEVBQUUsSUFBSSxRQUFRLE1BQU0sUUFBUSxNQUFNLFVBQVU7QUFDOUM7QUFHTyxJQUFNLFFBQVEsQ0FBQyxHQUFXLFNBQWlCLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxNQUFNLElBQUksS0FBSyxHQUFHO0FBRTVFLElBQU0sV0FBVyxDQUFDLFNBQWUsU0FBUyxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sS0FBSyxNQUFNLEtBQUssU0FBUyxDQUFDO0FBRWhHLElBQU0sT0FBZTtBQUFBLEVBQ25CLEVBQUUsSUFBSSxLQUFLLE1BQU0sZ0JBQWdCLE1BQU0sUUFBUSxRQUFRLFNBQVMsUUFBUSxLQUFLO0FBQUEsRUFDN0UsRUFBRSxJQUFJLEtBQUssTUFBTSxxQkFBcUIsTUFBTSxRQUFRLFFBQVEsUUFBUSxRQUFRLE1BQU07QUFBQSxFQUNsRixFQUFFLElBQUksS0FBSyxNQUFNLGlCQUFpQixNQUFNLFFBQVEsUUFBUSxRQUFRLFFBQVEsTUFBTTtBQUFBLEVBQzlFLEVBQUUsSUFBSSxLQUFLLE1BQU0scUJBQXFCLE1BQU0sUUFBUSxRQUFRLFFBQVEsUUFBUSxNQUFNO0FBQ3BGO0FBR08sU0FBUyxTQUFTLE9BQXNCO0FBQzdDLFFBQU0sSUFBSyxTQUFTLENBQUM7QUFDckIsUUFBTSxRQUFRLEVBQUUsU0FBUztBQUN6QixTQUFPO0FBQUEsSUFDTCxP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QzVGO0FBQUEsRUFFQSxNQUFNLEtBQUssSUFBWSxRQUFnQixPQUErQjtBQUNwRSxVQUFNLE9BQU8sS0FBSyxLQUFLLE1BQU0sS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLEVBQUU7QUFDcEQsUUFBSSxDQUFDLEtBQU07QUFDWCxVQUFNLE9BQU8sS0FBSyxLQUFLLE1BQU0sT0FBTyxDQUFDLE1BQU0sTUFBTSxJQUFJO0FBQ3JELFNBQUssU0FBUztBQUVkLFVBQU0sU0FBUyxVQUFVLFNBQVksU0FBWSxLQUFLLE9BQU8sQ0FBQyxNQUFNLEVBQUUsV0FBVyxNQUFNLEVBQUUsS0FBSztBQUM5RixTQUFLLE9BQU8sU0FBUyxLQUFLLFFBQVEsTUFBTSxJQUFJLEtBQUssUUFBUSxHQUFHLElBQUk7QUFDaEUsU0FBSyxLQUFLLFFBQVE7QUFDbEIsVUFBTSxLQUFLLEtBQUs7QUFBQSxFQUNsQjtBQUFBLEVBRUEsTUFBTSxPQUFPLE1BQTJCO0FBQ3RDLFVBQU0sT0FBTyxNQUFNLHFCQUFHLE9BQU8sS0FBSyxLQUFLO0FBQUEsTUFDckMsT0FBTztBQUFBLE1BQWUsT0FBTztBQUFBLE1BQVEsT0FBTyxLQUFLO0FBQUEsTUFBTSxRQUFRO0FBQUEsTUFDL0QsVUFBVSxDQUFDLE1BQU8sRUFBRSxLQUFLLElBQUksT0FBTztBQUFBLElBQ3RDLENBQUM7QUFDRCxRQUFJLFNBQVMsS0FBTTtBQUNuQixTQUFLLE9BQU8sS0FBSyxLQUFLO0FBQ3RCLFVBQU0sS0FBSyxLQUFLO0FBQUEsRUFDbEI7QUFBQSxFQUVBLE1BQU0sT0FBTyxNQUEyQjtBQUN0QyxTQUFLLEtBQUssUUFBUSxLQUFLLEtBQUssTUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU8sS0FBSyxFQUFFO0FBQ2hFLFVBQU0sS0FBSyxLQUFLO0FBQ2hCLHlCQUFHLE9BQU8sV0FBVyxLQUFLLElBQUksSUFBSSxFQUFFLE1BQU0sVUFBVSxDQUFDO0FBQUEsRUFDdkQ7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImNvdW50IiwgImNhcmQiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAibmFtZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
