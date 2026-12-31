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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG4gIC8qKiBXaGVyZSB0aGUgZmxvYXRpbmcgYnV0dG9uJ3MgdGFiIHN0YW5kcyBhbG9uZyB0aGUgZWRnZS4gKi9cbiAgdGFiQXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gICAgdGFiQXQ6IHMudGFiQXQsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgY29uc3QgbGluZXMgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1R3by1saW5lIHJvd3MnKVxuICAgICAgLnNldERlc2MoJ1Nob3cgZGV0YWlscyB1bmRlciBlYWNoIGl0ZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJykub25DaGFuZ2UoKG9uKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLmRlbnNpdHkgPSBvbiA/ICdkZXRhaWxlZCcgOiAnY29tcGFjdCc7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pKTtcbiAgICAvLyBOYW1lcyB0aGUgc2F2ZWQga2V5LCBzbyBhIHByb2plY3QgbWF5IHNldCB0aGlzIHJvdyBmb3IgaXRzZWxmLlxuICAgIHVpLnNldHRpbmdzLnNhdmVzKGxpbmVzLCBwbHVnaW4sICdkZW5zaXR5JywgJ2NvbXBhY3QnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KGl0ZW1zKVxuICAgICAgLnNldE5hbWUoJ1N5bmMnKVxuICAgICAgLnNldERlc2MoJ05vdCBhdmFpbGFibGUgaW4gdGhpcyBzYW1wbGUuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb24oJ29mZicsICdPZmYnKSlcbiAgICAgIC5zZXREaXNhYmxlZCh0cnVlKTtcblxuICAgIGNvbnN0IGFjY2VzcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdBY2Nlc3MnLCB7IGRlc2M6ICdEZW1vIHZhbHVlczogbm90aGluZyBpcyBzaGFyZWQuJyB9KTtcbiAgICBjb25zdCBjYXJkID0gdWkuc2V0dGluZ3MuY2FyZChhY2Nlc3MsIHsgbmFtZTogJ0l0ZW0gc3luYycsIGRlc2M6ICdzYW1wbGUnLCBpY29uOiAncmVmcmVzaC1jdycsIHN0YXR1czogeyB0ZXh0OiAnTm90IGNvbm5lY3RlZCcsIHRvbmU6ICd3YXJuaW5nJyB9IH0pO1xuICAgIHVpLmFjdGlvbihjYXJkLmhlYWQuY29udHJvbEVsLCAncmVjb25uZWN0JywgeyBvbkNsaWNrOiAoKSA9PiBjYXJkLnNldFN0YXR1cyh7IHRleHQ6ICdDb25uZWN0ZWQnLCB0b25lOiAnc3VjY2VzcycgfSkgfSk7XG4gICAgdWkuc2V0dGluZ3MudmF1bHRTY29wZShjYXJkLmJvZHksIHtcbiAgICAgIHZhbHVlOiBwbHVnaW4uZGF0YS5zY29wZSxcbiAgICAgIHZhdWx0czogW3sgaWQ6ICd3b3JrJywgbmFtZTogJ1dvcmsnIH0sIHsgaWQ6ICdub3RlcycsIG5hbWU6ICdOb3RlcycgfSwgeyBpZDogJ29sZCcsIG5hbWU6ICdBcmNoaXZlJywgZGlzYWJsZWQ6ICdDbG9zZWQgcHJvamVjdCcgfV0sXG4gICAgICBjb25maXJtQWxsOiAoKSA9PiB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnQWxsb3cgYWxsIHByb2plY3RzJywgbWVzc2FnZTogJ0xldCBldmVyeSBwcm9qZWN0IHVzZSBpdGVtIHN5bmM/JywgYWN0aW9uOiAnQWxsb3cgYWxsJyB9KSxcbiAgICAgIG9uQ2hhbmdlOiAoc2NvcGUpID0+IHtcbiAgICAgICAgcGx1Z2luLmRhdGEuc2NvcGUgPSBzY29wZTtcbiAgICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyUHJvamVjdHModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Byb2plY3RzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2F2ZWQuJyB9KSk7XG4gIH1cblxuICAvKiogVGhlIHR3byBwYXJ0cyB0aGF0IHNheSB3aGljaCBwcm9qZWN0LiBgPy5gOiBhIEhlbGVuaXRlIGZyb20gYmVmb3JlIERlY2VtYmVyIDIwMjYgZG9lcyBub3QgaGF2ZSB0aGVtLiAqL1xuICBwcml2YXRlIHJlbmRlclByb2plY3RzKHJvd3M6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgZmlsdGVyID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyb3dzKS5zZXROYW1lKCdQcm9qZWN0IGZpbHRlcicpLnNldERlc2MoJ0ZpcnN0IGluIHRoZSBoZWFkZXIgb2YgYSBwYWdlIHRoYXQgaG9sZHMgbW9yZSB0aGFuIG9uZSBwcm9qZWN0LicpO1xuICAgIGNvbnN0IGRyYXdGaWx0ZXIgPSAodmFsdWU6ICd0aGlzJyB8ICdhbGwnKTogdm9pZCA9PiB7XG4gICAgICBmaWx0ZXIuY29udHJvbEVsLmVtcHR5KCk7XG4gICAgICB1aS5wcm9qZWN0RmlsdGVyPy4oZmlsdGVyLmNvbnRyb2xFbCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgdmFsdWUsIG9uQ2hhbmdlOiBkcmF3RmlsdGVyIH0pO1xuICAgIH07XG4gICAgZHJhd0ZpbHRlcigndGhpcycpO1xuXG4gICAgLy8gQSBwbHVnaW4ncyBvd24gc2V0dGluZ3MgbmVlZCBubyBjb2RlIGZvciB0aGlzOiB0YWcgdGhlaXIga2V5cyBpbiB0aGUgbWFuaWZlc3QncyBgaGVsZW5pdGUuc2V0dGluZ3NgLlxuICAgIGNvbnN0IHNvcnQgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpXG4gICAgICAuc2V0TmFtZSgnU29ydCBieScpXG4gICAgICAuc2V0RGVzYygnVGhlIGZvbGRlciBpY29uIHNldHMgdGhpcyByb3cgZm9yIG9uZSBwcm9qZWN0IG9ubHkuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKHsgbmFtZTogJ05hbWUnLCBkdWU6ICdEdWUgZGF0ZScgfSkpO1xuICAgIGNvbnN0IGhlcmUgPSB1aS5zZXR0aW5ncy5vbmx5SGVyZT8uKHNvcnQsIHsgcHJvamVjdDogJ0dhcmRlbicsIG9uOiB0cnVlLCBhbGw6ICdOYW1lJywgb25DaGFuZ2U6IChvbikgPT4gaGVyZT8udXBkYXRlKHsgb24sIGFsbDogJ05hbWUnIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJJdGVtcyhwYWdlOiBIVE1MRWxlbWVudCwgb25DaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBOb3RoaW5nIGVsc2UgcmVkcmF3cyB0aGUgdGFibGU6IGFmdGVyIGEgZGVsZXRlIGl0IHRha2VzIHRoZSBuZXcgcm93cywgYW5kIHRoZSBzdWItcGFnZSBzdGF5cyBvcGVuLlxuICAgIGNvbnN0IHRhYmxlID0gaXRlbVRhYmxlKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLnBsdWdpbi5kYXRhLml0ZW1zLCAoKSA9PiB7XG4gICAgICB0YWJsZS5zZXRSb3dzKHRoaXMucGx1Z2luLmRhdGEuaXRlbXMpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgbW9yZSB0aGFuIG9uZSBwYWdlIGRyYXdzIGZvciBhbiBpdGVtOiBpdHMgdGFibGUsIGl0cyBtZW51IGFuZCBpdHMgZGV0YWlscyBkaWFsb2cuXG5pbXBvcnQgeyB1aSwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuLyoqIGBvblJlbW92ZWRgIHJ1bnMgYWZ0ZXIgYSBkZWxldGUsIGZvciBhIHRhYmxlIHRoYXQgbm90aGluZyBlbHNlIHJlZHJhd3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRhYmxlKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIHJvd3M6IEl0ZW1bXSwgb25SZW1vdmVkPzogKCkgPT4gdm9pZCkge1xuICByZXR1cm4gdWkudGFibGU8SXRlbT4oZWwsIHtcbiAgICBjb2x1bW5zOiBbXG4gICAgICB7IGtleTogJ25hbWUnLCB0aXRsZTogJ05hbWUnLCBjZWxsOiAocikgPT4gci5uYW1lIH0sXG4gICAgICB7IGtleTogJ2tpbmQnLCB0aXRsZTogJ0tpbmQnLCBmaXQ6IHRydWUsIGNlbGw6IChyLCB0ZCkgPT4gdm9pZCB1aS5iYWRnZSh0ZCwgci5raW5kKSB9LFxuICAgICAgeyBrZXk6ICdzdGF0dXMnLCB0aXRsZTogJ1N0YXR1cycsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQodGQsIHN0YXR1c09mKHIpLnRleHQsIHN0YXR1c09mKHIpLnRvbmUpIH0sXG4gICAgXSxcbiAgICByb3dzLFxuICAgIGVtcHR5OiAnTm8gaXRlbXMgeWV0LicsXG4gICAgLy8gYGRlbGV0ZWAgYXNrcyBiZWZvcmUgaXQgcnVucywgbmFtaW5nIHRoZSBpdGVtLlxuICAgIGFjdGlvbnM6IChyLCBjZWxsKSA9PiB2b2lkIHVpLmFjdGlvbihjZWxsLCAnZGVsZXRlJywge1xuICAgICAgYXBwOiBwbHVnaW4uYXBwLCBzdWJqZWN0OiByLm5hbWUsXG4gICAgICBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5yZW1vdmUocik7XG4gICAgICAgIG9uUmVtb3ZlZD8uKCk7XG4gICAgICB9LFxuICAgIH0pLFxuICB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1NZW51KHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdPcGVuJywgaWNvbjogJ3BhbmVsLXJpZ2h0LW9wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSkgfSxcbiAgICB7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9LFxuICAgICdzZXBhcmF0b3InLFxuICAgIC4uLlNUQVRVU0VTLm1hcCgocykgPT4gKHsgdGl0bGU6IHMudGV4dCwgY2hlY2tlZDogaXRlbS5zdGF0dXMgPT09IHMuaWQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgcy5pZCkgfSkpLFxuICAgICdzZXBhcmF0b3InLFxuICAgIHtcbiAgICAgIHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0ocGx1Z2luLmFwcCwge1xuICAgICAgICB0aXRsZTogYERlbGV0ZSAke2l0ZW0ubmFtZX1gLCBtZXNzYWdlOiBgRGVsZXRlICR7aXRlbS5uYW1lfT8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSxcbiAgICAgICAgb25Db25maXJtOiAoKSA9PiBwbHVnaW4ucmVtb3ZlKGl0ZW0pLFxuICAgICAgfSksXG4gICAgfSxcbiAgXTtcbn1cblxuLyoqIEEgZGlhbG9nIHdpdGggdGhlIGNvbnRlbnQgb24gdGhlIGxlZnQgYW5kIGl0cyBwcm9wZXJ0aWVzIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvcGVuSXRlbShwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbTogSXRlbSk6IFByb21pc2U8dW5rbm93bj4ge1xuICBsZXQgbmFtZSA9IGl0ZW0ubmFtZTtcbiAgcmV0dXJuIHVpLmRpYWxvZyhwbHVnaW4uYXBwLCB7XG4gICAgdGl0bGU6ICdFZGl0IGl0ZW0nLFxuICAgIHdpZHRoOiAnd2lkZScsXG4gICAgcmVuZGVyOiAoYm9keSwgY3R4KSA9PiB7XG4gICAgICBjb25zdCB7IG1haW4sIHNpZGUgfSA9IGN0eC5zaWRlUGFuZWwoKTtcbiAgICAgIHVpLnRleHRJbnB1dCh1aS5maWVsZChtYWluLCB7IGxhYmVsOiAnTmFtZScsIGZpbGw6IHRydWUgfSkuY29udHJvbCwgeyB2YWx1ZTogbmFtZSwgb25JbnB1dDogKHYpID0+IChuYW1lID0gdikgfSk7XG4gICAgICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgICAgIHsga2V5OiAnS2luZCcsIHZhbHVlOiBpdGVtLmtpbmQgfSxcbiAgICAgICAgeyBrZXk6ICdTdGF0dXMnLCB2YWx1ZTogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB7IGtleTogJ1Bpbm5lZCcsIHZhbHVlOiBpdGVtLnBpbm5lZCA/ICdZZXMnIDogJ05vJyB9LFxuICAgICAgXSk7XG4gICAgfSxcbiAgICBhY3Rpb25zOiBbe1xuICAgICAgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jIChjdHgpID0+IHtcbiAgICAgICAgaWYgKCFuYW1lLnRyaW0oKSkgdGhyb3cgbmV3IEVycm9yKCdFbnRlciBhIG5hbWUuJyk7XG4gICAgICAgIGl0ZW0ubmFtZSA9IG5hbWUudHJpbSgpO1xuICAgICAgICBhd2FpdCBwbHVnaW4uc2F2ZSgpO1xuICAgICAgICBjdHguY2xvc2UobnVsbCk7XG4gICAgICB9LFxuICAgIH1dLFxuICB9KTtcbn1cbiIsICIvLyBUaGUgXCJEZXNpZ24tc3lzdGVtIHBhcnRzXCIgdGFiOiBhIHBhbmUgaGVhZGVyLCB0YWJzLCBhbmQgb25lIHBhZ2UgcGVyIHRhYi5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBQYW5lV2F0Y2gsIHR5cGUgVGFic0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgZHJhd0JvYXJkLCBkcmF3Qm9hcmRMaXN0IH0gZnJvbSAnLi9wYWdlcy9ib2FyZCc7XG5pbXBvcnQgeyBkcmF3Q2FyZHMgfSBmcm9tICcuL3BhZ2VzL2NhcmRzJztcbmltcG9ydCB7IGRyYXdEaWFsb2dzIH0gZnJvbSAnLi9wYWdlcy9kaWFsb2dzJztcbmltcG9ydCB7IGRyYXdJbnB1dHMgfSBmcm9tICcuL3BhZ2VzL2lucHV0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbXMsIHR5cGUgSXRlbUZpbHRlciB9IGZyb20gJy4vcGFnZXMvaXRlbXMnO1xuaW1wb3J0IHsgZHJhd1N0YXR1cyB9IGZyb20gJy4vcGFnZXMvc3RhdHVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzYW1wbGUtZGVzaWduLXN5c3RlbSc7XG5cbmV4cG9ydCBjb25zdCBQQUdFUyA9IFtcbiAgeyBpZDogJ2l0ZW1zJywgdGV4dDogJ0l0ZW1zJyB9LFxuICB7IGlkOiAnYm9hcmQnLCB0ZXh0OiAnQm9hcmQnIH0sXG4gIHsgaWQ6ICdpbnB1dHMnLCB0ZXh0OiAnSW5wdXRzJyB9LFxuICB7IGlkOiAnc3RhdHVzJywgdGV4dDogJ1N0YXR1cycgfSxcbiAgeyBpZDogJ2NhcmRzJywgdGV4dDogJ0NhcmRzJyB9LFxuICB7IGlkOiAnZGlhbG9ncycsIHRleHQ6ICdEaWFsb2dzJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFnZUlkID0gKHR5cGVvZiBQQUdFUylbbnVtYmVyXVsnaWQnXTtcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHBhZ2U6IFBhZ2VJZCA9ICdpdGVtcyc7XG4gIHByaXZhdGUgdGFiczogVGFic0hhbmRsZTxQYWdlSWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGVhZGVyOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhbGUgPSBmYWxzZTtcbiAgLyoqIEZyZWVzIHdoYXQgdGhlIGRyYXduIHBhZ2UgaG9sZHMuICovXG4gIHByaXZhdGUgbGVhdmVQYWdlID0gKCkgPT4ge307XG4gIC8qKiBLZXB0IGhlcmUgc28gYSByZWRyYXcgYWZ0ZXIgYSBzYXZlIGRvZXMgbm90IGxvc2UgdGhlIHNlYXJjaCBvciB0aGUgbGF5b3V0LiAqL1xuICBwcml2YXRlIGZpbHRlcjogSXRlbUZpbHRlciA9IHsgcXVlcnk6ICcnLCBraW5kOiAnYWxsJywgbGF5b3V0OiAnbGlzdCcgfTtcbiAgLyoqIFdoaWNoIHBhbmUgdGhlIHZpZXcgaXMgaW46IHRoZSBCb2FyZCBwYWdlIGlzIGEgbGlzdCBpbiBhIHNpZGUgcGFuZWwgb3IgYSBuYXJyb3cgcGFuZS4gKi9cbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG5cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0Rlc2lnbi1zeXN0ZW0gcGFydHMnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29tcG9uZW50JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMudGFicyA9IHVpLnRhYnM8UGFnZUlkPih0aGlzLmNvbnRlbnRFbCwge1xuICAgICAgdGFiczogUEFHRVMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucGFnZSA9IGlkO1xuICAgICAgICB0aGlzLmRyYXdQYWdlKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIC8vIE9ubHkgdGhlIHBhZ2UgdGhhdCBoYXMgYSBzZWNvbmQgZGVzaWduIGlzIHJlZHJhd24sIHNvIHdoYXQgd2FzIHR5cGVkIG9uIGFub3RoZXIgcGFnZSBzdGF5cy5cbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSB0aGlzLmRyYXdQYWdlKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLndhdGNoPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5sZWF2ZVBhZ2UoKSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogQ2FsbGVkIGFmdGVyIHRoZSB0YWIgaXMgbW92ZWQsIGFtb25nIG90aGVyIHJlc2l6ZXMuICovXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoYXQgc2hvd3MgdGhlIHBsdWdpbidzIGRhdGEsIGFmdGVyIGEgZHJhZyBpZiBvbmUgaXMgdW5kZXIgd2F5LiBUaGUgSW5wdXRzIGFuZCBEaWFsb2dzIHBhZ2VzIGhvbGQgd2hhdCB0aGUgdXNlciB0eXBlZCBvciBvcGVuZWQsIHNvIHRoZXkgYXJlIGxlZnQgYWxvbmUuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmcpIHtcbiAgICAgIHRoaXMuc3RhbGUgPSB0cnVlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmRyYXdIZWFkZXIoKTtcbiAgICB0aGlzLnRhYnM/LnNldEJhZGdlKCdpdGVtcycsIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKTtcbiAgICAvLyBSaWdodCBhZnRlciBvcGVuaW5nIHRoZXJlIGlzIG5vIHBhZ2UgeWV0LlxuICAgIGNvbnN0IGtlZXBzID0gdGhpcy5wYWdlID09PSAnaW5wdXRzJyB8fCB0aGlzLnBhZ2UgPT09ICdkaWFsb2dzJztcbiAgICBpZiAoIWtlZXBzIHx8ICF0aGlzLnRhYnM/LmVsLm5leHRFbGVtZW50U2libGluZykgdGhpcy5kcmF3UGFnZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBob2xkKGRyYWdnaW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZyA9IGRyYWdnaW5nO1xuICAgIGlmIChkcmFnZ2luZyB8fCAhdGhpcy5zdGFsZSkgcmV0dXJuO1xuICAgIHRoaXMuc3RhbGUgPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmhlYWRlcj8ucmVtb3ZlKCk7XG4gICAgdGhpcy5oZWFkZXIgPSB1aS5wYW5lSGVhZGVyKHRoaXMuY29udGVudEVsLCBbXG4gICAgICB7IGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgaXRlbScsIGlkOiAnYWRkJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnBsdWdpbi5hZGRJdGVtKCkgfSxcbiAgICAgIC8vIE9uZSBsaW5lIG9yIHR3byBwZXIgcm93LiBUaGUgaGVhZGVyIGlzIHJlYnVpbHQgb24gYSBjaGFuZ2UsIHNvIHRoZSBpY29uIGZvbGxvd3MuXG4gICAgICB1aS5kZW5zaXR5QWN0aW9uKHRoaXMucGx1Z2luLmRhdGEuZGVuc2l0eSwgKGRlbnNpdHkpID0+IHtcbiAgICAgICAgdGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5ID0gZGVuc2l0eTtcbiAgICAgICAgdm9pZCB0aGlzLnBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICB0aGlzLmxlYXZlUGFnZSgpO1xuICAgIHRoaXMubGVhdmVQYWdlID0gKCkgPT4ge307XG4gICAgd2hpbGUgKHRoaXMudGFicz8uZWwubmV4dFNpYmxpbmcpIHRoaXMudGFicy5lbC5uZXh0U2libGluZy5yZW1vdmUoKTtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHVpLnBhbmVDb250ZXh0KGVsKS5jb21wYWN0O1xuICAgIC8vIEEgYm9hcmQgZmlsbHMgaXRzIHBhbmU6IHRoZSBjbGFzcyBnb2VzIG9uIHRoZSBib2FyZCdzIGNvbnRhaW5lciwgYW5kIHRoZSBib2FyZCBpcyBkcmF3biBzdHJhaWdodCBpbnRvIGl0LlxuICAgIGVsLnRvZ2dsZUNsYXNzKCdoZWwtYm9hcmQtcGFnZScsIHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCk7XG4gICAgaWYgKHRoaXMucGFnZSA9PT0gJ2JvYXJkJyAmJiAhY29tcGFjdCkgcmV0dXJuIGRyYXdCb2FyZChlbCwgdGhpcy5wbHVnaW4sIChkcmFnZ2luZykgPT4gdGhpcy5ob2xkKGRyYWdnaW5nKSk7XG4gICAgY29uc3QgcGFnZSA9IGVsLmNyZWF0ZURpdigpO1xuICAgIC8vIFRoZSBwYWdlJ3MgcGFkZGluZyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gaXRzIGNhcmRzIGFuZCBzdGF0ZXMuXG4gICAgcGFnZS5hZGRDbGFzcygnaGVsLXBhZ2UnKTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnKSBkcmF3Qm9hcmRMaXN0KHBhZ2UsIHRoaXMucGx1Z2luKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpdGVtcycpIGRyYXdJdGVtcyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5maWx0ZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2lucHV0cycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0lucHV0cyhwYWdlLCB0aGlzLmFwcCk7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc3RhdHVzJykgZHJhd1N0YXR1cyhwYWdlKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdjYXJkcycpIHRoaXMubGVhdmVQYWdlID0gZHJhd0NhcmRzKHBhZ2UpO1xuICAgIGVsc2UgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3RGlhbG9ncyhwYWdlLCB0aGlzLnBsdWdpbiwgdGhpcy5jb250YWluZXJFbCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbXMgYXMgYSBib2FyZDogZHJhZyBhIGNhcmQgYmV0d2VlbiBsYW5lcywgb3IgdXNlIGl0cyBtZW51IChkcmFnZ2luZyBoYXMgbm8ga2V5Ym9hcmQgZXF1aXZhbGVudCkuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTIH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBpdGVtTWVudSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFRoZSBib2FyZCB3aGVyZSBpdCBkb2VzIG5vdCBmaXQgKGEgc2lkZSBwYW5lbCwgYSBuYXJyb3cgcGFuZSk6IG9uZSBsaW5lIHBlciBpdGVtLCBncm91cGVkIGJ5IGxhbmUuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkTGlzdChlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKTogdm9pZCB7XG4gIHVpLmJ1dHRvbih1aS50b29sYmFyKGVsLCB7IGxhYmVsOiAnQm9hcmQnIH0pLCB7IHRleHQ6ICdBZGQgaXRlbScsIGljb246ICdwbHVzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBzdGF0dXMudGV4dCwgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogaXRlbS5uYW1lLCBtZXRhOiBpdGVtLmtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSwgbWVudTogKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSB9KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIGBob2xkYCBzdG9wcyByZWRyYXdzIHdoaWxlIGEgY2FyZCBpcyBkcmFnZ2VkOiBhIHJlZHJhdyB3b3VsZCB0YWtlIHRoZSBjYXJkIGF3YXkuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0JvYXJkKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvbGQ6IChkcmFnZ2luZzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBib2FyZCA9IHVpLmJvYXJkKGVsLCB7XG4gICAgbGFiZWw6ICdJdGVtcycsXG4gICAgb25EcmFnU3RhcnQ6ICgpID0+IGhvbGQodHJ1ZSksXG4gICAgb25EcmFnRW5kOiAoKSA9PiBob2xkKGZhbHNlKSxcbiAgICBvbkRyb3A6IChpZCwgbGFuZSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IHN0YXR1cyA9IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGxhbmUpO1xuICAgICAgaWYgKHN0YXR1cykgdm9pZCBwbHVnaW4ubW92ZShpZCwgc3RhdHVzLmlkLCBpbmRleCk7XG4gICAgfSxcbiAgfSk7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzID09PSBzdGF0dXMuaWQpO1xuICAgIGNvbnN0IGxhbmUgPSBib2FyZC5sYW5lKHsgaWQ6IHN0YXR1cy5pZCwgbGFiZWw6IHN0YXR1cy50ZXh0LCB0aXRsZTogc3RhdHVzLnRleHQsIG9uVGl0bGVDbGljazogKCkgPT4gdWkubm90aWNlKGAke2l0ZW1zLmxlbmd0aH0gaW4gJHtzdGF0dXMudGV4dH1gKSB9KTtcbiAgICB1aS5iYWRnZShsYW5lLmhlYWQsIFN0cmluZyhpdGVtcy5sZW5ndGgpLCBzdGF0dXMudG9uZSk7XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUobGFuZS5saXN0LCAnTm8gaXRlbXMnLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgY2FyZCA9IGxhbmUuY2FyZCh7XG4gICAgICAgIGlkOiBpdGVtLmlkLFxuICAgICAgICBsYWJlbDogaXRlbS5uYW1lLFxuICAgICAgICBvbk9wZW46ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSxcbiAgICAgICAgY2hlY2s6IHsgY2hlY2tlZDogc3RhdHVzLmlkID09PSAnZG9uZScsIGxhYmVsOiBgRG9uZTogJHtpdGVtLm5hbWV9YCwgb25Ub2dnbGU6IChkb25lKSA9PiB2b2lkIHBsdWdpbi5tb3ZlKGl0ZW0uaWQsIGRvbmUgPyAnZG9uZScgOiAndG9kbycsIDApIH0sXG4gICAgICB9KTtcbiAgICAgIGNhcmQuY29udGVudC5zZXRUZXh0KGl0ZW0ubmFtZSk7XG4gICAgICB1aS5tb3JlQnV0dG9uKGNhcmQuYWN0aW9ucywgKCkgPT4gaXRlbU1lbnUocGx1Z2luLCBpdGVtKSk7XG4gICAgICB1aS5iYWRnZShjYXJkLm1ldGEsIGl0ZW0ua2luZCk7XG4gICAgICBpZiAoaXRlbS5waW5uZWQpIHVpLmNoaXAoY2FyZC5tZXRhLCAnUGlubmVkJywgeyB0b25lOiAnYWNjZW50JyB9KTtcbiAgICB9XG4gICAgaWYgKHN0YXR1cy5pZCA9PT0gJ3RvZG8nKSB1aS5idXR0b24obGFuZS5mb290ZXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAnbGluaycsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgfVxufVxuIiwgIi8vIFBhcnRzIHRoYXQgZ3JvdXAgY29udGVudDogY2FyZHMsIGRpc2Nsb3N1cmUgY2FyZHMsIGtleS12YWx1ZSBsaXN0cywgY29kZSBibG9ja3MsIGNoYW5nZWQgbGluZXMsIGNvbW1lbnQgdGhyZWFkcywgYW5kIHRoZSBwYXJ0cyBmb3Jcbi8vIGNvbGxlY3Rpb25zIHdpdGggYXJ0d29yayBhbmQgZmlndXJlcyAobWVkaWEgY2FyZHMsIHJhdGluZ3MsIHN0YXQgdGlsZXMsIGhlYWRpbmdzLCBhIG1vbnRoIGdyaWQpLCBhbmQgdGhlIHBhcnRzIHRoYXRcbi8vIGNoYW5nZSB0aGUgbGF5b3V0IGFzIHRoZSBwYW5lbCBpcyByZXNpemVkLlxuaW1wb3J0IHsgdWksIHR5cGUgRHJhd2VySGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogUmV0dXJucyB3aGF0IGZyZWVzIHRoZSBwYWdlOiB0aGUgbGF5b3V0cyB3YXRjaGluZyBpdHMgd2lkdGguICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NhcmRzKGVsOiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCBjYXJkID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCcpLCB7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gIHVpLnN0YXR1c1RleHQoY2FyZC5ib2R5LCAnU3luY2VkIGEgbWludXRlIGFnbycsICdzdWNjZXNzJyk7XG4gIHVpLmJ1dHRvbihjYXJkLmZvb3RlciwgeyB0ZXh0OiAnT3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdPcGVuZWQgUmVhZGluZyBsaXN0JykgfSk7XG5cbiAgY29uc3Qgd2FybmluZyA9IHVpLmNhcmQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhcmQgdGhhdCBuZWVkcyBhdHRlbnRpb24nKSwgeyB0aXRsZTogJ1doaWNoIGZvbGRlcj8nLCBpY29uOiAnY2lyY2xlLWhlbHAnLCB0b25lOiAnd2FybmluZycsIGF0dGVudGlvbjogdHJ1ZSB9KTtcbiAgdWkuY2hvaWNlTGlzdCh3YXJuaW5nLmJvZHksIHtcbiAgICBsYWJlbDogJ0ZvbGRlcicsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlcycsIHRleHQ6ICdOb3RlcycsIGtleTogJzEnIH0sIHsgdmFsdWU6ICdhcmNoaXZlJywgdGV4dDogJ0FyY2hpdmUnLCBrZXk6ICcyJyB9XSxcbiAgICBvbkNoYW5nZTogKHYpID0+IHZvaWQgdWkubm90aWNlKGBQaWNrZWQgJHt2fWApLFxuICB9KTtcblxuICAvLyBXaXRob3V0IGBvblRvZ2dsZWAgYSBkaXNjbG9zdXJlIGNhcmQgb3BlbnMgYW5kIGNsb3NlcyBpdHNlbGYuXG4gIGNvbnN0IG1vcmUgPSB1aS5kaXNjbG9zdXJlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEaXNjbG9zdXJlJyksIHsgdGl0bGU6ICdBYm91dCB0aGlzIGxpc3QnLCBzdW1tYXJ5OiAnTm90ZXMgYW5kIGxpbmtzJywgb3BlbjogdHJ1ZSB9KTtcbiAgdWkuYmFkZ2UobW9yZS5sZWFkLCAnMScsICdhY2NlbnQnKTtcbiAgdWkua2V5VmFsdWUobW9yZS5ib2R5LCBbXG4gICAgeyBrZXk6ICdGb2xkZXInLCB2YWx1ZTogJ05vdGVzL0xpc3RzJyB9LFxuICAgIHsga2V5OiAnS2luZHMnLCB2YWx1ZTogWydub3RlJywgJ2xpbmsnXSwgaXNOZXc6IChrKSA9PiBrID09PSAnbGluaycgfSxcbiAgICB7IGtleTogJ1NlY3JldHMnLCB2YWx1ZTogW10sIGVtcHR5OiAnTm9uZScgfSxcbiAgXSk7XG5cbiAgLy8gT25seSBzaG93biBoZXJlOiBhIHBhZ2Ugb2YgeW91ciBvd24gb3BlbnMgdGhlIHN0ZXAsIGFuZCByZXBvcnRzIGl0IHRvIHRoZSB0YWIncyBoaXN0b3J5LlxuICB1aS5icmVhZGNydW1icyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQnJlYWRjcnVtYnMnKSwge1xuICAgIGl0ZW1zOiBbeyBpZDogJ2dhcmRlbicsIHRleHQ6ICdHYXJkZW4nIH0sIHsgaWQ6ICdiZWRzJywgdGV4dDogJ0JlZHMnIH0sIHsgaWQ6ICdyb3NlcycsIHRleHQ6ICdSb3NlcycgfV0sXG4gICAgb25TZWxlY3Q6IChpZCkgPT4gdWkubm90aWNlKGBPcGVuICR7aWR9YCksXG4gIH0pO1xuXG4gIC8vIEEgdGFibGUgb2YgY29udGVudHM6IGEgcGFuZWwgdGhhdCBmb2xkcyBmcm9tIGl0cyBoZWFkIGJlc2lkZSBhIHdpZGUgcGFnZSwgdGlja3MgYmVzaWRlIGEgbmFycm93IG9uZS5cbiAgY29uc3QgY29udGVudHMgPSB1aS50b2ModWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RhYmxlIG9mIGNvbnRlbnRzJyksIHtcbiAgICBpdGVtczogW3sgaWQ6ICdjYXJkJywgdGV4dDogJ0NhcmQnIH0sIHsgaWQ6ICdkaXNjbG9zdXJlJywgdGV4dDogJ0Rpc2Nsb3N1cmUnLCBsZXZlbDogMiB9LCB7IGlkOiAnY29kZScsIHRleHQ6ICdDb2RlIGJsb2NrJyB9XSxcbiAgICBhY3RpdmU6ICdjYXJkJyxcbiAgICBvblNlbGVjdDogKGlkKSA9PiBjb250ZW50cy5zZXRBY3RpdmUoaWQpLFxuICB9KTtcblxuICBkcmF3UGVlayhlbCk7XG5cbiAgdWkuY29kZUJsb2NrKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2RlIGJsb2NrJyksIFwiY29uc3QgY2FyZCA9IHVpLmNhcmQoZWwsIHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcXG51aS5zdGF0dXNUZXh0KGNhcmQuYm9keSwgJ1N5bmNlZCBhIG1pbnV0ZSBhZ28nLCAnc3VjY2VzcycpO1wiLCB7IGxhYmVsOiAnQ2FyZCBjb2RlJyB9KTtcblxuICB1aS5kaWZmKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGFuZ2VkIGxpbmVzJyksIFtcbiAgICB7IGtpbmQ6ICdnYXAnLCBjb3VudDogNCB9LFxuICAgIHsga2luZDogJ3NhbWUnLCB0ZXh0OiAnIyMgUmVhZGluZyBsaXN0JyB9LFxuICAgIHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0OiAnVHdvIG5vdGVzIHRvIHJlYWQuJyB9LFxuICAgIHsga2luZDogJ2FkZGVkJywgdGV4dDogJ1RocmVlIG5vdGVzIHRvIHJlYWQuJyB9LFxuICBdLCB7XG4gICAgbGFiZWw6ICdDaGFuZ2VzIHRvIHRoZSByZWFkaW5nIGxpc3QnLFxuICAgIGxpbmVBY3Rpb246IHsgaWNvbjogJ2NvcHknLCBsYWJlbDogJ0NvcHkgdGhpcyBsaW5lJywgb25DbGljazogKGF0KSA9PiB2b2lkIG5hdmlnYXRvci5jbGlwYm9hcmQud3JpdGVUZXh0KGF0LmxpbmUudGV4dCkgfSxcbiAgICBvbkxpbmU6IChhdCkgPT4geyBpZiAoYXQubGluZS5raW5kID09PSAnYWRkZWQnKSB1aS50aHJlYWRUZXh0KGF0LnVuZGVyKCksICdBIHBsYWNlIHVuZGVyIGEgbGluZSwgZm9yIGEgcmVtYXJrLicpOyB9LFxuICB9KTtcblxuICBjb25zdCBoZWFkaW5nID0gdWkuc2VjdGlvbkhlYWRpbmcoZWwsIHsgdGl0bGU6ICdDb2xsZWN0aW9uJywgZXh0cmE6ICczIGl0ZW1zJywgbGV2ZWw6IDMgfSk7XG4gIHVpLmJ1dHRvbihoZWFkaW5nLmFjdGlvbnMsIHsgdGV4dDogJ1JlZnJlc2gnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVXAgdG8gZGF0ZScpIH0pO1xuICB1aS5zdGF0VGlsZXMoZWwsIFt7IHZhbHVlOiAnMycsIGxhYmVsOiAnSXRlbXMnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMyBpdGVtcycpIH0sIHsgdmFsdWU6ICcxJywgbGFiZWw6ICdVbnJlYWQnIH1dKTtcbiAgY29uc3QgZ3JpZCA9IHVpLm1lZGlhR3JpZChlbCwgeyBtaW5XaWR0aDogMTIwIH0pO1xuICBmb3IgKGNvbnN0IHRpdGxlIG9mIFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJ10pIHtcbiAgICBjb25zdCBpdGVtID0gdWkubWVkaWFDYXJkKGdyaWQsIHsgYXJ0OiB7IHRpdGxlIH0sIHRpdGxlIH0pO1xuICAgIHVpLnJhdGluZyhpdGVtLmJvZHksIHsgdmFsdWU6IDQgfSk7XG4gICAgdWkuZmlndXJlcyhpdGVtLmJvZHksIFt7IHRleHQ6ICcxMicsIGxhYmVsOiAnTm90ZXMnLCBpY29uOiAnZmlsZS10ZXh0JyB9XSk7XG4gICAgdWkuYnV0dG9uKGl0ZW0uZm9vdGVyLCB7IHRleHQ6ICdPcGVuJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoYE9wZW5lZCAke3RpdGxlfWApIH0pO1xuICB9XG4gIHVpLmFydHdvcmsodWkubWVkaWFHcmlkKGVsLCB7IGxheW91dDogJ3N0cmlwJywgbWluV2lkdGg6IDgwIH0pLCB7IHRpdGxlOiAnTm8gY292ZXInLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnTm8gY292ZXIgeWV0JykgfSk7XG4gIHVpLm1vbnRoR3JpZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9udGgnKSwgeyBtb250aDogbmV3IERhdGUoKSwgZXZlbnRzOiAoZGF5KSA9PiAoZGF5LmVuZHNXaXRoKCctMTUnKSA/IFt7IHRpdGxlOiAnUmV2aWV3JywgbGVhZDogJzk6MDAnIH1dIDogW10pIH0pO1xuICAvLyBPbmUgbnVtYmVyIGEgZGF5LCB3aXRoIGEgZGF5IHBpY2tlZDogYSBjb3VudCB0byBjbGljayB0aHJvdWdoIHRvIGEgbGlzdC5cbiAgY29uc3QgY291bnRlZCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb250aCBvZiBjb3VudHMnKTtcbiAgdWkubW9udGhHcmlkKGNvdW50ZWQsIHsgbW9udGg6IG5ldyBEYXRlKCksIG9uZUxpbmU6IHRydWUsIG1heDogMSwgcGlja2VkOiBgJHtuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgNyl9LTE2YCwgZXZlbnRzOiAoZGF5KSA9PiAoLy0oMDJ8MDl8MTYpJC8udGVzdChkYXkpID8gW3sgdGl0bGU6ICc0JywgdG9vbHRpcDogJzQgZmluaXNoZWQnIH1dIDogW10pIH0pO1xuXG4gIGNvbnN0IHRhbGsgPSB1aS50aHJlYWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RocmVhZCcpKTtcbiAgdGFsay5ldmVudCgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IGFza2VkID0gdGFsay5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYXNrZWQuZWwsIHsgY29tcGFjdDogdHJ1ZSwgdGl0bGU6ICdBZGEnLCBpY29uOiAndXNlcicgfSkuYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICBjb25zdCBhbnN3ZXIgPSBhc2tlZC5yZXBsaWVzKCkuZW50cnkoKTtcbiAgdWkudGhyZWFkVGV4dCh1aS5jYXJkKGFuc3dlci5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ1lvdScsIGljb246ICd1c2VyJywgdG9uZTogJ2FjY2VudCcgfSkuYm9keSwgJ05vdCB5ZXQuXFxuQWZ0ZXIgdGhlIHJldmlldy4nKTtcblxuICBjb25zdCBjaGF0ID0gdWkuY2hhdCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2hhdCcpKTtcbiAgY2hhdC5zeXN0ZW0oJ05vdiAyNiwgOTowMCBBTSBcdTAwQjcgSXRlbSBhZGRlZCcpO1xuICBjb25zdCBxdWVzdGlvbiA9IGNoYXQubWVzc2FnZSh7IGF1dGhvcjogJ0FkYScsIGljb246ICd1c2VyJywgbWV0YTogJzk6MDIgQU0nIH0pO1xuICB1aS50aHJlYWRUZXh0KHF1ZXN0aW9uLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkudGhyZWFkVGV4dChjaGF0Lm1lc3NhZ2UoeyBzaWRlOiAnZW5kJywgbWV0YTogJzk6MDUgQU0nIH0pLmJvZHksICdOb3QgeWV0LicpO1xuXG4gIC8vIEFuIGFkZHJlc3MgYmFyOiBhIGxvY2F0aW9uIGF0IHJlc3QsIGEgYm94IHdpdGggZ3JvdXBlZCByZXN1bHRzIG9uY2UgY2xpY2tlZC5cbiAgY29uc3Qgc2hlbGZOYW1lcyA9IFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJ107XG4gIGNvbnN0IGJhciA9IHVpLm9tbmlib3godWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0FkZHJlc3MgYmFyJyksIHtcbiAgICBpY29uOiAnZmlsZS10ZXh0JyxcbiAgICBvblF1ZXJ5OiAocSkgPT4gYmFyLnNldFJlc3VsdHMoW3sgdGl0bGU6ICdTaGVsdmVzJywgcm93czogc2hlbGZOYW1lcy5maWx0ZXIoKG4pID0+IG4udG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxLnRvTG93ZXJDYXNlKCkpKS5tYXAoKHRpdGxlKSA9PiAoeyB0aXRsZSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSkpIH1dKSxcbiAgICBvbkNob29zZTogKHJvdykgPT4gdm9pZCB1aS5ub3RpY2UoYE9wZW5lZCAke3Jvdy50aXRsZX1gKSxcbiAgfSk7XG4gIGJhci5sb2NhdGlvbkVsLnNldFRleHQoJ1JlYWRpbmcgbGlzdCcpO1xuXG4gIC8vIFJvd3MgaW4gYSBuYXJyb3cgcGFuZSwgYSB0YWJsZSB3aGVyZSB0aGVyZSBpcyByb29tOiBkcmF3biBhZ2FpbiBhcyB0aGUgcGFuZWwgaXMgcmVzaXplZCBhY3Jvc3MgYSB3aWR0aC5cbiAgY29uc3Qgc2hlbHZlcyA9IFt7IG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBub3RlczogJzEyJyB9LCB7IG5hbWU6ICdJZGVhcycsIG5vdGVzOiAnNCcgfV07XG4gIGNvbnN0IGxheW91dCA9IHVpLnJlc3BvbnNpdmUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Jlc3BvbnNpdmUgbGF5b3V0JyksIHtcbiAgICByZW5kZXI6IChhcmVhLCBmb3JtYXQpID0+IHtcbiAgICAgIGlmIChmb3JtYXQgPT09ICduYXJyb3cnKSBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkubGlzdFJvdyhhcmVhLCB7IHRpdGxlOiBzLm5hbWUsIG1ldGE6IHMubm90ZXMgfSk7XG4gICAgICBlbHNlIHVpLnRhYmxlKGFyZWEsIHsgY29sdW1uczogW3sga2V5OiAnbmFtZScsIHRpdGxlOiAnU2hlbGYnLCBjZWxsOiAocykgPT4gcy5uYW1lIH0sIHsga2V5OiAnbm90ZXMnLCB0aXRsZTogJ05vdGVzJywgY2VsbDogKHMpID0+IHMubm90ZXMgfV0sIHJvd3M6IHNoZWx2ZXMgfSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIENhcmRzIHNpZGUgYnkgc2lkZSB0aGF0IHJlLXdyYXAgYnkgdGhlbXNlbHZlcy5cbiAgY29uc3Qgd3JhcHBpbmcgPSB1aS5jb2x1bW5HcmlkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2x1bW4gZ3JpZCcpLCB7IG1pbjogMjAwIH0pO1xuICBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkuY2FyZCh3cmFwcGluZywgeyB0aXRsZTogcy5uYW1lLCBjb21wYWN0OiB0cnVlIH0pO1xuICAvLyBBIGxpc3QgYW5kIHRoZSBzaGVsZiBpdCBvcGVuczogc2lkZSBieSBzaWRlLCBvciBvbmUgYXQgYSB0aW1lIHdpdGggQmFjayB3aGVuIHRoZSBwYW5lIGlzIG5hcnJvdy5cbiAgY29uc3QgbWQgPSB1aS5tYXN0ZXJEZXRhaWwodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xpc3QgYW5kIGl0ZW0nKSwgeyBvbkJhY2s6ICgpID0+IG1kLnNldE9wZW4oZmFsc2UpIH0pO1xuICBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkubGlzdFJvdyhtZC5tYXN0ZXIsIHsgdGl0bGU6IHMubmFtZSwgb25DbGljazogKCkgPT4geyBtZC5kZXRhaWwuc2V0VGV4dChzLm5hbWUpOyBtZC5zZXRPcGVuKHRydWUpOyB9IH0pO1xuICAvLyBPbmUgdGhpbmcgZnJvbSB0aGUgcGFnZSwgYXQgaXRzIHJpZ2h0IGVkZ2UuIEEgcGx1Z2luIHBhc3NlcyBpdHMgdmlldyBhcyBgcGFnZWAsIGFuZCBjbG9zZXMgaXQgd2hlbiB0aGUgcGFnZSBnb2VzLlxuICBsZXQgZHJhd2VyOiBEcmF3ZXJIYW5kbGUgfCBudWxsID0gbnVsbDtcbiAgY29uc3QgY2xvc2VEcmF3ZXIgPSAoKSA9PiB7XG4gICAgZHJhd2VyPy5kZXN0cm95KCk7XG4gICAgZHJhd2VyID0gbnVsbDtcbiAgfTtcbiAgY29uc3Qgb3BlbmVyID0gdWkuYnV0dG9uKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEcmF3ZXInKSwge1xuICAgIHRleHQ6ICdBYm91dCB0aGUgcmVhZGluZyBsaXN0JyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBjb25zdCBjbG9zZSA9ICgpID0+IHtcbiAgICAgICAgY2xvc2VEcmF3ZXIoKTtcbiAgICAgICAgb3BlbmVyLmVsLmZvY3VzKCk7XG4gICAgICB9O1xuICAgICAgZHJhd2VyID0gdWkuZHJhd2VyKHsgbGFiZWw6ICdSZWFkaW5nIGxpc3QnLCBwYWdlOiBlbC5wYXJlbnRFbGVtZW50ISwgb25DbG9zZTogY2xvc2UgfSk7XG4gICAgICBkcmF3ZXIuaGVhZC5jcmVhdGVEaXYoeyB0ZXh0OiAnUmVhZGluZyBsaXN0JyB9KTtcbiAgICAgIHVpLmJ1dHRvbihkcmF3ZXIuaGVhZCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd4JywgbGFiZWw6ICdDbG9zZScsIG9uQ2xpY2s6IGNsb3NlIH0pO1xuICAgICAgdWkua2V5VmFsdWUoZHJhd2VyLmJvZHksIFt7IGtleTogJ0ZvbGRlcicsIHZhbHVlOiAnTm90ZXMvTGlzdHMnIH1dKTtcbiAgICB9LFxuICB9KTtcbiAgLy8gVGhlIHNhbWUgd2F0Y2ggb24gYW4gZWxlbWVudCBvZiB5b3VyIG93biwgdG8gY2hhbmdlIHNvbWV0aGluZyB3aXRob3V0IHJlZHJhd2luZyBpdC5cbiAgY29uc3Qgc3RhdHVzID0gdWkuc3RhdHVzVGV4dChlbCwgYEZvcm1hdDogJHtsYXlvdXQuZm9ybWF0fWApO1xuICBjb25zdCB3YXRjaCA9IHVpLndhdGNoRm9ybWF0KGxheW91dC5lbCwgKGZvcm1hdCkgPT4gc3RhdHVzLnNldFRleHQoYEZvcm1hdDogJHtmb3JtYXR9YCkpO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGxheW91dC5zdG9wKCk7XG4gICAgbWQuc3RvcCgpO1xuICAgIGNsb3NlRHJhd2VyKCk7XG4gICAgd2F0Y2guc3RvcCgpO1xuICB9O1xufVxuXG4vKiogQSBjYXJkIHRoYXQgbGlzdHMgdHdvIG9mIGl0cyBmaXZlIG5vdGVzOiBhIHJlc3Qgb2YgdGhlIHBvaW50ZXIsIG9yIGl0cyBsYXN0IGxpbmUsIGdyb3dzIGl0IHRvIGFsbCBvZiB0aGVtLiAqL1xuZnVuY3Rpb24gZHJhd1BlZWsoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIC8vIEEgcGFydCBuZXdlciB0aGFuIHRoZSBhcHAgaXQgcnVucyBpbiBpcyBub3QgdGhlcmU6IGxlYXZlIGl0cyBzZWN0aW9uIG91dCByYXRoZXIgdGhhbiBicmVhayB0aGUgcGFnZS5cbiAgaWYgKCF1aS5wZWVrKSByZXR1cm47XG4gIGNvbnN0IG5vdGVzID0gWydSZWFkaW5nIGxpc3QnLCAnSWRlYXMnLCAnUGFja2luZyBmb3IgdGhlIHRyaXAnLCAnUXVlc3Rpb25zIGZvciBBZGEnLCAnUmVjaXBlcyB0byB0cnknXTtcbiAgY29uc3QgZHJhdyA9IChwYXJlbnQ6IEhUTUxFbGVtZW50LCBjb3VudDogbnVtYmVyKSA9PiB7XG4gICAgY29uc3QgY2FyZCA9IHVpLmNhcmQocGFyZW50LCB7IHRpdGxlOiAnUGlubmVkIG5vdGVzJywgY29tcGFjdDogdHJ1ZSB9KTtcbiAgICBmb3IgKGNvbnN0IHRpdGxlIG9mIG5vdGVzLnNsaWNlKDAsIGNvdW50KSkgdWkubGlzdFJvdyhjYXJkLmJvZHksIHsgdGl0bGUsIGljb246ICdmaWxlLXRleHQnIH0pO1xuICAgIHJldHVybiBjYXJkO1xuICB9O1xuICBjb25zdCBjYXJkID0gZHJhdyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCB0aGF0IGdyb3dzJyksIDIpO1xuICBjb25zdCBtb3JlID0gdWkuYnV0dG9uKGNhcmQuYm9keSwgeyB0ZXh0OiBgKyR7bm90ZXMubGVuZ3RoIC0gMn0gbW9yZWAsIHZhcmlhbnQ6ICdsaW5rJyB9KTtcbiAgdWkucGVlayhjYXJkLmVsLCB7IGxhYmVsOiAnQWxsIHBpbm5lZCBub3RlcycsIGRyYXc6IChwYXJlbnQpID0+IHZvaWQgZHJhdyhwYXJlbnQsIG5vdGVzLmxlbmd0aCksIHRyaWdnZXJzOiBbbW9yZS5lbF0gfSk7XG59XG4iLCAiLy8gRXZlcnl0aGluZyB0aGF0IG9wZW5zIG92ZXIgdGhlIHBhZ2U6IG1vZGFscywgcG9wb3ZlcnMsIG1lbnVzIGFuZCBub3RpY2VzLCBhbmQgdGhlIHN0YW5kYXJkIGFjdGlvbnMuXG5pbXBvcnQgeyB1aSwgdHlwZSBBY3Rpb25JZCwgdHlwZSBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgeyBkcmF3RmxvYXRpbmcgfSBmcm9tICcuL2Zsb2F0aW5nJztcblxuLyoqIGBob3N0YCBpcyB3aGF0IHRoZSBmbG9hdGluZyBidXR0b24gc2l0cyBvdmVyLiBSZXR1cm5zIHdoYXQgcmVtb3ZlcyBpdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3RGlhbG9ncyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBob3N0OiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICBjb25zdCB7IGFwcCB9ID0gcGx1Z2luO1xuXG4gIGNvbnN0IG1vZGFscyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01vZGFscycpLCB7IGxhYmVsOiAnTW9kYWxzJyB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdDb25maXJtJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNvbmZpcm0oYXBwLCB7IHRpdGxlOiAnRGlzY2FyZCBjaGFuZ2VzJywgbWVzc2FnZTogJ0Rpc2NhcmQgdGhlIGNoYW5nZXMgdG8gdGhpcyBpdGVtPycsIGFjdGlvbjogJ0Rpc2NhcmQnLCBkYW5nZXI6IHRydWUgfSksXG4gIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7IHRleHQ6ICdQcm9tcHQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLnByb21wdChhcHAsIHsgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiAnUmVhZGluZyBsaXN0JywgYWN0aW9uOiAnUmVuYW1lJyB9KSB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdDaG9vc2UnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuY2hvb3NlKGFwcCwge1xuICAgICAgdGl0bGU6ICdQaWNrIGEgdGVtcGxhdGUnLFxuICAgICAgb3B0aW9uczogW3sgdmFsdWU6ICdibGFuaycsIHRleHQ6ICdCbGFuaycsIGRldGFpbDogJ0FuIGVtcHR5IG5vdGUnLCBpY29uOiAnZmlsZScgfSwgeyB2YWx1ZTogJ2RhaWx5JywgdGV4dDogJ0RhaWx5IG5vdGUnLCBkZXRhaWw6ICdIZWFkaW5ncyBmb3IgdGhlIGRheScsIGljb246ICdjYWxlbmRhcicgfV0sXG4gICAgfSksXG4gIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0Zvcm0nLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuZm9ybShhcHAsIHtcbiAgICAgIHRpdGxlOiAnSW1wb3J0IGl0ZW1zJywgYWN0aW9uOiAnSW1wb3J0JywgbWVzc2FnZTogJ0NvcGllcyB0aGUgaXRlbXMgZnJvbSBhIGZvbGRlciBpbnRvIHRoaXMgbGlzdC4nLFxuICAgICAgZmllbGRzOiBbXG4gICAgICAgIHsgaWQ6ICdwYXRoJywga2luZDogJ3RleHQnLCBsYWJlbDogJ0ZvbGRlcicsIHBsYWNlaG9sZGVyOiAnTm90ZXMvTGlzdHMnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICd3aGVuJywga2luZDogJ2Nob2ljZScsIGxhYmVsOiAnV2hlbicsIHZhbHVlOiAnbm93Jywgb3B0aW9uczogW3sgdmFsdWU6ICdub3cnLCBsYWJlbDogJ05vdycgfSwgeyB2YWx1ZTogJ2xhdGVyJywgbGFiZWw6ICdUb25pZ2h0JyB9XSB9LFxuICAgICAgICB7IGlkOiAncGFydHMnLCBraW5kOiAnbXVsdGknLCBsYWJlbDogJ0luY2x1ZGUnLCB2YWx1ZTogWyd0YWdzJ10sIG9wdGlvbnM6IFt7IHZhbHVlOiAndGFncycsIGxhYmVsOiAnVGFncycgfSwgeyB2YWx1ZTogJ2xpbmtzJywgbGFiZWw6ICdMaW5rcycgfV0gfSxcbiAgICAgICAgeyBpZDogJ29wZW4nLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ09wZW4gd2hlbiBkb25lJywgdmFsdWU6IHRydWUgfSxcbiAgICAgIF0sXG4gICAgfSksXG4gIH0pO1xuICB1aS5idXR0b24obW9kYWxzLCB7XG4gICAgdGV4dDogJ0RpYWxvZycsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5kaWFsb2coYXBwLCB7XG4gICAgICB0aXRsZTogJ0V4cG9ydCBpdGVtcycsIGljb246ICdkb3dubG9hZCcsXG4gICAgICByZW5kZXI6IChib2R5KSA9PiB2b2lkIHVpLmtleVZhbHVlKGJvZHksIFt7IGtleTogJ0l0ZW1zJywgdmFsdWU6IFN0cmluZyhwbHVnaW4uZGF0YS5pdGVtcy5sZW5ndGgpIH0sIHsga2V5OiAnRm9ybWF0JywgdmFsdWU6ICdNYXJrZG93bicgfV0pLFxuICAgICAgYWN0aW9uczogW3sgdGV4dDogJ0V4cG9ydCcsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKGN0eCkgPT4gY3R4LmNsb3NlKCdleHBvcnRlZCcpIH1dLFxuICAgIH0pLFxuICB9KTtcblxuICBjb25zdCBpdGVtcyA9ICgpOiBNZW51SXRlbVNwZWNbXSA9PiBbXG4gICAgeyB0aXRsZTogJ1JlbmFtZScsIGljb246ICdwZW5jaWwnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnUmVuYW1lJykgfSxcbiAgICB7IHRpdGxlOiAnUGlubmVkJywgY2hlY2tlZDogdHJ1ZSwgb25DbGljazogKCkgPT4ge30gfSxcbiAgICAnc2VwYXJhdG9yJyxcbiAgICB7IHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdEZWxldGUnKSB9LFxuICBdO1xuICBjb25zdCBmbG9hdGluZyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1BvcG92ZXJzIGFuZCBtZW51cycpLCB7IGxhYmVsOiAnUG9wb3ZlcnMgYW5kIG1lbnVzJyB9KTtcbiAgY29uc3QgYW5jaG9yID0gdWkuYnV0dG9uKGZsb2F0aW5nLCB7XG4gICAgdGV4dDogJ1BvcG92ZXInLFxuICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgIGNvbnN0IHBvcCA9IHVpLnBvcG92ZXIoYW5jaG9yLmVsLCB7IHRpdGxlOiAnUXVpY2sgbm90ZScsIGljb246ICdtZXNzYWdlLWNpcmNsZScsIHF1b3RlOiAnVGhlIHRleHQgaXQgaXMgYWJvdXQuJyB9KTtcbiAgICAgIHVpLnRleHRJbnB1dChwb3AuYm9keSwgeyBwbGFjZWhvbGRlcjogJ0FkZCBhIG5vdGUnLCBsYWJlbDogJ05vdGUnIH0pO1xuICAgICAgdWkuYnV0dG9uKHBvcC5mb290ZXIsIHsgdGV4dDogJ1NhdmUnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHBvcC5jbG9zZSgpIH0pO1xuICAgIH0sXG4gIH0pO1xuICAvLyBVbmRlciB0aGUgYnV0dG9uLCBub3QgYXQgdGhlIHBvaW50ZXI6IGEgYnV0dG9uIHByZXNzZWQgZnJvbSB0aGUga2V5Ym9hcmQgaGFzIG5vIHBvaW50ZXIgcG9zaXRpb24uXG4gIGNvbnN0IG9wZW5lciA9IHVpLmJ1dHRvbihmbG9hdGluZywge1xuICAgIHRleHQ6ICdNZW51JyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBjb25zdCB7IGxlZnQsIGJvdHRvbSB9ID0gb3BlbmVyLmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgdWkubWVudShpdGVtcygpLCB7IHg6IGxlZnQsIHk6IGJvdHRvbSB9LCB7IGRvYzogb3BlbmVyLmVsLm93bmVyRG9jdW1lbnQgfSk7XG4gICAgfSxcbiAgfSk7XG4gIHVpLm1lbnVCdXR0b24oZmxvYXRpbmcsIHsgdGV4dDogJ0FkZCB0b1x1MjAyNicsIGl0ZW1zIH0pO1xuICB1aS5tb3JlQnV0dG9uKGZsb2F0aW5nLCBpdGVtcyk7XG4gIHVpLnNwbGl0QnV0dG9uKGZsb2F0aW5nLCB7IHRleHQ6ICdTaGFyZScsIGxhYmVsOiAnTW9yZSB3YXlzIHRvIHNoYXJlJywgaXRlbXM6IGl0ZW1zKCksIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdTaGFyZWQnKSB9KTtcblxuICBjb25zdCBub3RpY2VzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTm90aWNlcycpLCB7IGxhYmVsOiAnTm90aWNlcycgfSk7XG4gIGZvciAoY29uc3Qga2luZCBvZiBbJ2luZm8nLCAnc3VjY2VzcycsICdlcnJvciddIGFzIGNvbnN0KSB7XG4gICAgdWkuYnV0dG9uKG5vdGljZXMsIHsgdGV4dDoga2luZCwgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoYFRoaXMgaXMgYSAke2tpbmR9IG5vdGljZS5gLCB7IGtpbmQgfSkgfSk7XG4gIH1cbiAgdWkuYnV0dG9uKG5vdGljZXMsIHtcbiAgICB0ZXh0OiAnV2l0aCBhbiBhY3Rpb24nLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCcyIGl0ZW1zIG5lZWQgcmV2aWV3LicsIHsgYWN0aW9uOiB7IHRleHQ6ICdSZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnUmV2aWV3aW5nLicpIH0gfSksXG4gIH0pO1xuXG4gIGNvbnN0IGxlYXZlID0gZHJhd0Zsb2F0aW5nKGVsLCBwbHVnaW4sIGhvc3QpO1xuXG4gIC8vIEEgc3RhbmRhcmQgYWN0aW9uIGhhcyBpdHMgaWNvbiwgbGFiZWwgYW5kIGxvb2sgYWxyZWFkeS4gYGRlbGV0ZWAgYW5kIGByZW1vdmVgIGFzayBmaXJzdC5cbiAgY29uc3QgYWN0aW9ucyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1N0YW5kYXJkIGFjdGlvbnMnKSwgeyBsYWJlbDogJ1N0YW5kYXJkIGFjdGlvbnMnIH0pO1xuICBmb3IgKGNvbnN0IGlkIG9mIE9iamVjdC5rZXlzKHVpLlNUQU5EQVJEX0FDVElPTlMpIGFzIEFjdGlvbklkW10pIHtcbiAgICB1aS5hY3Rpb24oYWN0aW9ucywgaWQsIHsgYXBwLCBzdWJqZWN0OiAnRXhhbXBsZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKHVpLlNUQU5EQVJEX0FDVElPTlNbaWRdLmxhYmVsKSB9KTtcbiAgfVxuICByZXR1cm4gbGVhdmU7XG59XG4iLCAiLy8gdWkuZmxvYXRpbmdCdXR0b246IGEgdGFiIG9uIHRoZSBib3R0b20gZWRnZSBvZiB0aGUgdmlldywgd2l0aCBhIHNtYWxsIGNvbnZlcnNhdGlvbiBpbiBpdHMgcGFuZWwuIHVpLmZsb2F0aW5nQm94OiBhIG5vdGVcbi8vIHdyaXR0ZW4gYmVzaWRlIHRoZSBwYWdlLCBtaW5pbWl6ZWQgdG8gYSB0YWIgb2YgaXRzIG93bi5cbmltcG9ydCB7IHVpLCB0eXBlIEZsb2F0aW5nQm94SGFuZGxlLCB0eXBlIEZsb2F0aW5nUGVlayB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuLyoqIFB1dHMgdGhlIHRhYiBvdmVyIGBob3N0YCBhbmQgaXRzIGNvbnRyb2xzIGluIGBlbGAuIFJldHVybnMgd2hhdCByZW1vdmVzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdGbG9hdGluZyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBob3N0OiBIVE1MRWxlbWVudCk6ICgpID0+IHZvaWQge1xuICAvLyBBIHBhcnQgbmV3ZXIgdGhhbiB0aGUgYXBwIGl0IHJ1bnMgaW4gaXMgbm90IHRoZXJlOiBsZWF2ZSBpdHMgc2VjdGlvbiBvdXQgcmF0aGVyIHRoYW4gYnJlYWsgdGhlIHBhZ2UuXG4gIGlmICghdWkuZmxvYXRpbmdCdXR0b24pIHJldHVybiAoKSA9PiB7fTtcbiAgbGV0IHBlZWs6IEZsb2F0aW5nUGVlayB8IG51bGwgPSBudWxsO1xuICBjb25zdCBjbG9zZVBlZWsgPSAoKSA9PiB7XG4gICAgcGVlaz8uY2xvc2UoKTtcbiAgICBwZWVrID0gbnVsbDtcbiAgfTtcbiAgY29uc3Qgb3JiID0gdWkuZmxvYXRpbmdCdXR0b24oaG9zdCwge1xuICAgIHN0YXRlOiB7IHJlcGx5OiB0cnVlIH0sXG4gICAgc2l6ZTogcGx1Z2luLmRhdGEucGFuZWxTaXplLFxuICAgIG9uUmVzaXplOiAoc2l6ZSkgPT4ge1xuICAgICAgcGx1Z2luLmRhdGEucGFuZWxTaXplID0gc2l6ZTtcbiAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICB9LFxuICAgIGF0OiBwbHVnaW4uZGF0YS50YWJBdCxcbiAgICBvbk1vdmU6IChhdCkgPT4ge1xuICAgICAgcGx1Z2luLmRhdGEudGFiQXQgPSBhdDtcbiAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICB9LFxuICAgIC8vIE9wZW5pbmcgaXQgcmVhZHMgdGhlIHJlcGx5LlxuICAgIG9uVG9nZ2xlOiAob3BlbikgPT4ge1xuICAgICAgaWYgKCFvcGVuKSByZXR1cm47XG4gICAgICBjbG9zZVBlZWsoKTtcbiAgICAgIG9yYi5zZXRTdGF0ZSh7fSk7XG4gICAgfSxcbiAgfSk7XG4gIG9yYi5wYW5lbC50aXRsZSh7IHRleHQ6ICdSZWFkaW5nIGxpc3QnLCB0b25lOiAnYWNjZW50Jywgc3RhdHVzTGFiZWw6ICdPcGVuJyB9KTtcbiAgY29uc3QgdGFsayA9IHVpLmNoYXQob3JiLnBhbmVsLmJvZHkpO1xuICBjb25zdCBzYXkgPSAodGV4dDogc3RyaW5nKSA9PiB1aS50aHJlYWRUZXh0KHRhbGsubWVzc2FnZSh7IHNpZGU6ICdlbmQnIH0pLmJvZHksIHRleHQpO1xuICB1aS50aHJlYWRUZXh0KHRhbGsubWVzc2FnZSh7IGF1dGhvcjogJ0FkYScsIGljb246ICd1c2VyJyB9KS5ib2R5LCAnU2hvdWxkIHRoaXMgZ28gaW4gdGhlIGFyY2hpdmU/Jyk7XG4gIHVpLmJ1dHRvbihvcmIucGFuZWwuYWN0aW9ucywgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdjaGVjaycsIGxhYmVsOiAnTWFyayBhcyBkb25lJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0RvbmUnKSB9KTtcbiAgdWkuY29tcG9zZXIob3JiLnBhbmVsLmZvb3QsIHsgbGF5b3V0OiAnY2FyZCcsIHN1Ym1pdEljb246ICdhcnJvdy11cCcsIHBsYWNlaG9sZGVyOiAnUmVwbHlcdTIwMjYnLCBvblN1Ym1pdDogKHRleHQpID0+IHZvaWQgc2F5KHRleHQpIH0pO1xuXG4gIGNvbnN0IGNvbnRyb2xzID0gdWkudG9vbGJhcih1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRmxvYXRpbmcgYnV0dG9uJyksIHsgbGFiZWw6ICdGbG9hdGluZyBidXR0b24nIH0pO1xuICB1aS5idXR0b24oY29udHJvbHMsIHtcbiAgICB0ZXh0OiAnUGVlaycsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgb3JiLnNldE9wZW4oZmFsc2UpO1xuICAgICAgY29uc3Qgc2hvd24gPSBvcmIucGVlayh7IHRpdGxlOiAnUmVhZGluZyBsaXN0JywgdG9uZTogJ2FjY2VudCcsIHN0YXR1c0xhYmVsOiAnT3BlbicsIHRleHQ6ICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nLCBvbkNsaWNrOiAoKSA9PiBvcmIuc2V0T3Blbih0cnVlKSB9KTtcbiAgICAgIHBlZWsgPSBzaG93bjtcbiAgICAgIHVpLmJ1dHRvbihzaG93bi5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Rpc21pc3MnLCBvbkNsaWNrOiBjbG9zZVBlZWsgfSk7XG4gICAgICB1aS5idXR0b24oc2hvd24ucGlja3MsIHtcbiAgICAgICAgdGV4dDogJ05vdCB5ZXQnLFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgICAgc2F5KCdOb3QgeWV0LicpO1xuICAgICAgICAgIG9yYi5zZXRPcGVuKHRydWUpO1xuICAgICAgICB9LFxuICAgICAgfSk7XG4gICAgfSxcbiAgfSk7XG4gIGxldCBib3g6IEZsb2F0aW5nQm94SGFuZGxlIHwgbnVsbCA9IG51bGw7XG4gIGlmICh1aS5mbG9hdGluZ0JveClcbiAgICB1aS5idXR0b24oY29udHJvbHMsIHtcbiAgICAgIHRleHQ6ICdGbG9hdGluZyBib3gnLFxuICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICAvLyBPbmUgYXQgYSB0aW1lOiB0aGUgYnV0dG9uIGJyaW5ncyBiYWNrIHRoZSBvbmUgdGhhdCBpcyB0aGVyZS5cbiAgICAgICAgaWYgKGJveCkgcmV0dXJuIGJveC5yZXN0b3JlKCk7XG4gICAgICAgIGJveCA9IHVpLmZsb2F0aW5nQm94KGhvc3QsIHsgdGl0bGU6ICdOZXcgbm90ZScsIGljb246ICdub3RlYm9vay1wZW4nLCBvbkNsb3NlOiAoKSA9PiAoYm94ID0gbnVsbCkgfSk7XG4gICAgICAgIHVpLmNvbXBvc2VyKGJveC5ib2R5LCB7IGxheW91dDogJ2NhcmQnLCBzdWJtaXRJY29uOiAnYXJyb3ctdXAnLCBwbGFjZWhvbGRlcjogJ1dyaXRlIHdoaWxlIHlvdSBsb29rIGF0IHRoZSBwYWdlJywgb25TdWJtaXQ6ICgpID0+IGJveD8uY2xvc2UoKSB9KTtcbiAgICAgICAgYm94LnJlc3RvcmUoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgYm94Py5jbG9zZSgpO1xuICAgIG9yYi5kZXN0cm95KCk7XG4gIH07XG59XG4iLCAiLy8gQnV0dG9ucyBhbmQgZm9ybSBjb250cm9scy4gYHVpLnNldHRpbmdzLnNlY3Rpb25gIGlzIGEgaGVhZGluZyBhbmQgaXRzIGNvbnRhaW5lciwgaW4gYSB2aWV3IGFzIGluIGEgc2V0dGluZ3MgdGFiLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcblxuLyoqIFJldHVybnMgd2hhdCBmcmVlcyB0aGUgcGFnZSdzIGVkaXRvciwgZm9yIHdoZW4gdGhlIHBhZ2UgaXMgZHJhd24gb3Zlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SW5wdXRzKGVsOiBIVE1MRWxlbWVudCwgYXBwOiBBcHApOiAoKSA9PiB2b2lkIHtcbiAgY29uc3QgYnV0dG9ucyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0J1dHRvbnMnKSwgeyBsYWJlbDogJ0J1dHRvbiB2YXJpYW50cycgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEZWZhdWx0JyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ1ByaW1hcnknLCB2YXJpYW50OiAncHJpbWFyeScgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEYW5nZXInLCB2YXJpYW50OiAnZGFuZ2VyJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0xpbmsnLCB2YXJpYW50OiAnbGluaycgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3NldHRpbmdzJywgbGFiZWw6ICdDb25maWd1cmUnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnUHJlc3NlZCcsIHByZXNzZWQ6IHRydWUgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEaXNhYmxlZCcsIGRpc2FibGVkOiB0cnVlIH0pO1xuXG4gIGNvbnN0IGZpZWxkcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdGaWVsZHMnKTtcbiAgLy8gQSBmaWVsZCBuYW1lcyBpdHMgY29udHJvbCBhbmQgc2hvd3MgaXRzIGhpbnQgYW5kIGVycm9yLlxuICBjb25zdCBuYW1lID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnTmFtZScsIGhpbnQ6ICdTaG93biBpbiB0aGUgbGlzdHMuJywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KG5hbWUuY29udHJvbCwgeyB2YWx1ZTogJ1JlYWRpbmcgbGlzdCcsIG9uSW5wdXQ6ICh2KSA9PiBuYW1lLnNldEVycm9yKHYudHJpbSgpID8gbnVsbCA6ICdFbnRlciBhIG5hbWUuJykgfSk7XG4gIGNvbnN0IGtleSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0FQSSBrZXknLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQoa2V5LmNvbnRyb2wsIHsgc2VjcmV0OiB0cnVlLCBwbGFjZWhvbGRlcjogJ1Bhc3RlIHRoZSBrZXknIH0pO1xuICBjb25zdCBub3RlID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnRGVzY3JpcHRpb24nLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQobm90ZS5jb250cm9sLCB7IG11bHRpbGluZTogdHJ1ZSwgcm93czogMywgcGxhY2Vob2xkZXI6ICdXaGF0IHRoZSBpdGVtIGlzIGZvcicgfSk7XG4gIHVpLnRleHRJbnB1dCh1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdEdWUnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyB0eXBlOiAnZGF0ZScsIHZhbHVlOiAnMjAyNi0wMy0wNScgfSk7XG4gIHVpLnRleHRJbnB1dCh1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdCaWxsaW5nIG1vbnRoJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgdHlwZTogJ21vbnRoJywgdmFsdWU6ICcyMDI2LTAzJyB9KTtcbiAgY29uc3QgaW52YWxpZCA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0xpbWl0JywgaW5saW5lOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQoaW52YWxpZC5jb250cm9sLCB7IHR5cGU6ICdudW1iZXInLCB2YWx1ZTogJzAnIH0pO1xuICBpbnZhbGlkLnNldEVycm9yKCdFbnRlciBhIG51bWJlciBhYm92ZSAwLicpO1xuICBjb25zdCBraW5kID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnS2luZCcsIGlubGluZTogdHJ1ZSB9KTtcbiAgLy8gUGlja2VkIHdpdGggQ21kIGhlbGQsIGEga2luZCBpcyBmb3IgdGhpcyBpdGVtIG9ubHk6IHRoZSByaW5nIHNheXMgc28uXG4gIGNvbnN0IGtpbmRzID0gdWkuZHJvcGRvd24oa2luZC5jb250cm9sLCB7XG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGUnIH0sIHsgdmFsdWU6ICdsaW5rJywgdGV4dDogJ0xpbmsnIH1dLCB2YWx1ZTogJ25vdGUnLCBvbmNlOiB0cnVlLFxuICAgIG9uQ2hhbmdlOiAoX2tpbmQsIGZvck9uY2UpID0+IHVpLm9uY2UubWFyayhraW5kcy5lbCwgJ0tpbmQnLCBmb3JPbmNlID09PSB0cnVlKSxcbiAgfSk7XG5cbiAgY29uc3Qgc3dpdGNoZXMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnU3dpdGNoZXMgYW5kIHNsaWRlcnMnKTtcbiAgY29uc3QgdG9nZ2xlcyA9IHVpLnRvb2xiYXIoc3dpdGNoZXMsIHsgbGFiZWw6ICdTd2l0Y2hlcycgfSk7XG4gIHVpLnRvZ2dsZSh0b2dnbGVzLCB7IHZhbHVlOiB0cnVlLCBsYWJlbDogJ1Nob3cgZmluaXNoZWQgaXRlbXMnIH0pO1xuICB1aS50b2dnbGUodG9nZ2xlcywgeyB2YWx1ZTogZmFsc2UsIGxhYmVsOiAnU3luYyBpdGVtcycsIGRpc2FibGVkOiB0cnVlIH0pO1xuICB1aS5zbGlkZXIodWkuZmllbGQoc3dpdGNoZXMsIHsgbGFiZWw6ICdJdGVtcyBwZXIgcGFnZScsIGlubGluZTogdHJ1ZSB9KS5jb250cm9sLCB7IG1pbjogMTAsIG1heDogNTAsIHN0ZXA6IDUsIHZhbHVlOiAyNSwgbGFiZWw6ICdJdGVtcyBwZXIgcGFnZScsIG9uQ2hhbmdlOiAoKSA9PiB7fSB9KTtcblxuICBjb25zdCBsaXN0cyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdMaXN0cyB0byBwaWNrIGZyb20nKTtcbiAgdWkuY2hlY2tMaXN0KHVpLmZpZWxkKGxpc3RzLCB7IGxhYmVsOiAnU2hvdyBraW5kcycsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFtcbiAgICAgIHsgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGVzJywgZGV0YWlsOiAnTWFya2Rvd24gZmlsZXMgaW4gdGhpcyBwcm9qZWN0JyB9LFxuICAgICAgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGlua3MnIH0sXG4gICAgICB7IHZhbHVlOiAnZmlsZScsIHRleHQ6ICdGaWxlcycsIGRldGFpbDogJ05vdCBzdXBwb3J0ZWQgeWV0JywgZGlzYWJsZWQ6IHRydWUgfSxcbiAgICBdLFxuICAgIHZhbHVlOiBbJ25vdGUnLCAnbGluayddLFxuICB9KTtcbiAgdWkuY2hvaWNlTGlzdCh1aS5maWVsZChsaXN0cywgeyBsYWJlbDogJ09wZW4gaXRlbXMgaW4nLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBpbmRpY2F0b3I6ICdyYWRpbycsXG4gICAgb3B0aW9uczogW1xuICAgICAgeyB2YWx1ZTogJ3RhYicsIHRleHQ6ICdBIG5ldyB0YWInLCBkZXRhaWw6ICdLZWVwcyB0aGlzIHZpZXcgb3BlbicsIGljb246ICdwbHVzLXNxdWFyZScsIHRhZzogJ0RlZmF1bHQnLCBrZXk6ICcxJyB9LFxuICAgICAgeyB2YWx1ZTogJ3NwbGl0JywgdGV4dDogJ0Egc3BsaXQnLCBpY29uOiAnY29sdW1ucy0yJywga2V5OiAnMicgfSxcbiAgICAgIHsgdmFsdWU6ICd3aW5kb3cnLCB0ZXh0OiAnQSBuZXcgd2luZG93JywgaWNvbjogJ2FwcC13aW5kb3cnLCBrZXk6ICczJywgZGlzYWJsZWQ6IHRydWUgfSxcbiAgICBdLFxuICAgIHZhbHVlOiAndGFiJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuXG4gIGNvbnN0IGdyaWRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0ljb24gYW5kIGNvbG91ciBncmlkcycpO1xuICB1aS5waWNrZXJHcmlkKHVpLmZpZWxkKGdyaWRzLCB7IGxhYmVsOiAnSWNvbicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIG9wdGlvbnM6IFsnZm9sZGVyJywgJ3N0YXInLCAnYm9vaycsICdtdXNpYycsICdjb2RlJ10ubWFwKChuYW1lKSA9PiAoeyB2YWx1ZTogbmFtZSwgbGFiZWw6IG5hbWUsIGljb246IG5hbWUgfSkpLFxuICAgIHZhbHVlOiAnZm9sZGVyJyxcbiAgICBvbkNoYW5nZTogKCkgPT4ge30sXG4gIH0pO1xuICB1aS5waWNrZXJHcmlkKHVpLmZpZWxkKGdyaWRzLCB7IGxhYmVsOiAnQ29sb3VyJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogWydyZWQnLCAnb3JhbmdlJywgJ2dyZWVuJywgJ2JsdWUnLCAncHVycGxlJ10ubWFwKChuYW1lKSA9PiAoeyB2YWx1ZTogbmFtZSwgbGFiZWw6IG5hbWUsIGNvbG9yOiBgdmFyKC0tY29sb3ItJHtuYW1lfSlgIH0pKSxcbiAgICB2YWx1ZTogJ2JsdWUnLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG5cbiAgY29uc3QgY29tcG9zZSA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb21wb3NlcicpO1xuICB1aS5jb21wb3Nlcihjb21wb3NlLCB7XG4gICAgcGxhY2Vob2xkZXI6ICdBZGQgYSBjb21tZW50JywgaGludDogJ0VudGVyIHNlbmRzLCBTaGlmdCtFbnRlciBzdGFydHMgYSBuZXcgbGluZS4nLFxuICAgIG9uQXR0YWNoOiAoKSA9PiBbeyBuYW1lOiAnbm90ZXMubWQnIH1dLFxuICAgIG9uU3VibWl0OiAodGV4dCkgPT4gdm9pZCB1aS5ub3RpY2UoYFNlbnQ6ICR7dGV4dH1gKSxcbiAgfSk7XG5cbiAgLy8gTWFya2Rvd24gdGhhdCBpcyBub3QgYSBmaWxlIGlzIHdyaXR0ZW4gaW4gdGhlIGFwcCdzIG93biBlZGl0b3IsIG5vdCBpbiBhIHRleHQgYm94LlxuICBjb25zdCBtYXJrZG93biA9IHVpLmZpZWxkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNYXJrZG93bicpLCB7IGxhYmVsOiAnTm90ZXMnLCBoaW50OiAnTWFya2Rvd24gd29ya3MuJywgZmlsbDogdHJ1ZSB9KTtcbiAgY29uc3Qgbm90ZXMgPSB1aS5tYXJrZG93bkZpZWxkKGFwcCwgbWFya2Rvd24uY29udHJvbCwgeyB2YWx1ZTogJ1JlYWQgdGhlICoqZmlyc3QqKiBjaGFwdGVyLlxcblxcbi0gWyBdIHRha2Ugbm90ZXMnLCByb3dzOiAzIH0pO1xuICByZXR1cm4gKCkgPT4gbm90ZXMuZGVzdHJveSgpO1xufVxuIiwgIi8vIEEgdG9vbGJhciBvdmVyIHRoZSBpdGVtcywgc2hvd24gYXMgZ3JvdXBlZCBsaXN0IHJvd3Mgb3IgYXMgYSB0YWJsZS5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgU1RBVFVTRVMsIHN0YXR1c09mLCB0eXBlIEl0ZW0gfSBmcm9tICcuLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1NZW51LCBpdGVtVGFibGUsIG9wZW5JdGVtIH0gZnJvbSAnLi4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSXRlbUZpbHRlciB7XG4gIHF1ZXJ5OiBzdHJpbmc7XG4gIGtpbmQ6IHN0cmluZztcbiAgbGF5b3V0OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SXRlbXMoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgZmlsdGVyOiBJdGVtRmlsdGVyKTogdm9pZCB7XG4gIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdJdGVtIGZpbHRlcnMnIH0pO1xuICB1aS5zZWFyY2hJbnB1dChiYXIsIHtcbiAgICBwbGFjZWhvbGRlcjogJ1NlYXJjaCBpdGVtcycsIHZhbHVlOiBmaWx0ZXIucXVlcnksXG4gICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICBmaWx0ZXIucXVlcnkgPSBxO1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICB1aS5kcm9wZG93bihiYXIsIHtcbiAgICBsYWJlbDogJ0tpbmQnLCBjb21wYWN0OiB0cnVlLCB2YWx1ZTogZmlsdGVyLmtpbmQsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdhbGwnLCB0ZXh0OiAnQWxsIGtpbmRzJyB9LCB7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlcycgfSwgeyB2YWx1ZTogJ2xpbmsnLCB0ZXh0OiAnTGlua3MnIH1dLFxuICAgIG9uQ2hhbmdlOiAoa2luZCkgPT4ge1xuICAgICAgZmlsdGVyLmtpbmQgPSBraW5kO1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICB1aS5zZWdtZW50ZWQoYmFyLCB7XG4gICAgbGFiZWw6ICdWaWV3OicsIHZhbHVlOiBmaWx0ZXIubGF5b3V0LFxuICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnbGlzdCcsIHRleHQ6ICdMaXN0JyB9LCB7IHZhbHVlOiAndGFibGUnLCB0ZXh0OiAnVGFibGUnIH1dLFxuICAgIG9uQ2hhbmdlOiAobGF5b3V0KSA9PiB7XG4gICAgICBmaWx0ZXIubGF5b3V0ID0gbGF5b3V0O1xuICAgICAgZHJhdygpO1xuICAgIH0sXG4gIH0pO1xuICAvLyBgaGVsLXRvb2xiYXItZW5kYCBwdXNoZXMgYSBidXR0b24gdG8gdGhlIGZhciBlbmQgb2YgYSB0b29sYmFyLlxuICB1aS5idXR0b24oYmFyLCB7IHRleHQ6ICdBZGQgaXRlbScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4uYWRkSXRlbSgpIH0pLmVsLmNsYXNzTGlzdC5hZGQoJ2hlbC10b29sYmFyLWVuZCcpO1xuXG4gIGNvbnN0IGxpc3QgPSBlbC5jcmVhdGVEaXYoKTtcbiAgY29uc3QgZHJhdyA9ICgpOiB2b2lkID0+IHtcbiAgICBsaXN0LmVtcHR5KCk7XG4gICAgY29uc3QgcSA9IGZpbHRlci5xdWVyeS50b0xvd2VyQ2FzZSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gcGx1Z2luLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpLm5hbWUudG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxKSAmJiAoZmlsdGVyLmtpbmQgPT09ICdhbGwnIHx8IGkua2luZCA9PT0gZmlsdGVyLmtpbmQpKTtcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkge1xuICAgICAgdWkuZW1wdHlTdGF0ZShsaXN0LCBwbHVnaW4uZGF0YS5pdGVtcy5sZW5ndGggPyAnTm8gaXRlbXMgbWF0Y2guJyA6ICdObyBpdGVtcyB5ZXQuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChmaWx0ZXIubGF5b3V0ID09PSAndGFibGUnKSBpdGVtVGFibGUobGlzdCwgcGx1Z2luLCBpdGVtcyk7XG4gICAgZWxzZSBkcmF3R3JvdXBzKGxpc3QsIHBsdWdpbiwgaXRlbXMpO1xuICB9O1xuICBkcmF3KCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdHcm91cHMoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaXRlbXM6IEl0ZW1bXSk6IHZvaWQge1xuICBjb25zdCBkZXRhaWxlZCA9IHBsdWdpbi5kYXRhLmRlbnNpdHkgPT09ICdkZXRhaWxlZCc7XG4gIGZvciAoY29uc3Qgc3RhdHVzIG9mIFNUQVRVU0VTKSB7XG4gICAgY29uc3Qgcm93cyA9IGl0ZW1zLmZpbHRlcigoaSkgPT4gaS5zdGF0dXMgPT09IHN0YXR1cy5pZCk7XG4gICAgaWYgKCFyb3dzLmxlbmd0aCkgY29udGludWU7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IHN0YXR1cy50ZXh0LCBjb3VudDogcm93cy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIHJvd3MpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwge1xuICAgICAgICB0aXRsZTogaXRlbS5uYW1lLFxuICAgICAgICBkb3Q6IHsgdG9uZTogc3RhdHVzT2YoaXRlbSkudG9uZSwgbGFiZWw6IHN0YXR1c09mKGl0ZW0pLnRleHQgfSxcbiAgICAgICAgdGFnOiBpdGVtLnBpbm5lZCA/ICdQaW5uZWQnIDogdW5kZWZpbmVkLFxuICAgICAgICBtZXRhOiBpdGVtLmtpbmQsXG4gICAgICAgIC8vIFRoZSBkZXRhaWxlZCBkZW5zaXR5IGFkZHMgYSBzZWNvbmQgbGluZSBhbmQgYSBsaW5lIG9mIGNoaXBzLlxuICAgICAgICBzdWI6IGRldGFpbGVkID8gYCR7c3RhdHVzT2YoaXRlbSkudGV4dH0gXHUwMEI3IGFkZGVkIGZyb20gdGhlIHNhbXBsZWAgOiB1bmRlZmluZWQsXG4gICAgICAgIGNoaXBzOiBkZXRhaWxlZCAmJiBpdGVtLnBpbm5lZCA/IFt7IHRleHQ6ICdwaW5uZWQnLCB0b25lOiAnYWNjZW50JyB9LCBpdGVtLmtpbmRdIDogdW5kZWZpbmVkLFxuICAgICAgICBhY3Rpb25zOiBbeyBpY29uOiAncGVuY2lsJywgbGFiZWw6ICdSZW5hbWUnLCBpZDogJ3JlbmFtZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLnJlbmFtZShpdGVtKSB9XSxcbiAgICAgICAgb25DbGljazogKCkgPT4gdm9pZCBvcGVuSXRlbShwbHVnaW4sIGl0ZW0pLFxuICAgICAgICBtZW51OiAoKSA9PiBpdGVtTWVudShwbHVnaW4sIGl0ZW0pLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gUGFydHMgdGhhdCB0ZWxsIHRoZSB1c2VyIGhvdyB0aGluZ3Mgc3RhbmQ6IG1lc3NhZ2VzLCBsYWJlbHMsIHJlYWRpbmdzLCBhbmQgd2hhdCB0byBzaG93IHdpdGggbm90aGluZyB0byBzaG93LlxuaW1wb3J0IHsgdWksIHR5cGUgVG9uZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi4vZGF0YSc7XG5cbmNvbnN0IFRPTkVTOiBUb25lW10gPSBbJ2RlZmF1bHQnLCAnYWNjZW50JywgJ3N1Y2Nlc3MnLCAnd2FybmluZycsICdkYW5nZXInXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdTdGF0dXMoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIHVpLmhlcm8odWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0hlcm8nKSwge1xuICAgIHRpdGxlOiAnUGxhbiB5b3VyIGdhcmRlbicsXG4gICAgbGVhZDogJ0JlZHMsIHNlZWRzIGFuZCBhIGNhbGVuZGFyLCBmcm9tIHlvdXIgbm90ZXMuJyxcbiAgICBhY3Rpb25zOiBbeyB0ZXh0OiAnR2V0IHN0YXJ0ZWQnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKCdHZXQgc3RhcnRlZCcpIH0sIHsgdGV4dDogJ1NlZSBwcmljaW5nJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1NlZSBwcmljaW5nJykgfV0sXG4gIH0pO1xuXG4gIGNvbnN0IGNhbGxvdXRzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NhbGxvdXRzJyk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2luZm8nLCB0ZXh0OiAnSXRlbXMgYXJlIHNhdmVkIGluIHRoaXMgcHJvamVjdC4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdhY2NlbnQnLCB0ZXh0OiAnMiBpdGVtcyBhcmUgd2FpdGluZyBmb3IgeW91LicsIGFjdGlvbjogeyB0ZXh0OiAnUmV2aWV3Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ05vdGhpbmcgdG8gcmV2aWV3LicpIH0gfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ3N1Y2Nlc3MnLCB0ZXh0OiAnRXZlcnl0aGluZyBpcyB1cCB0byBkYXRlLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ3dhcm5pbmcnLCB0ZXh0OiAnVGhpcyBsaW5rIGhhcyBub3QgYmVlbiBjaGVja2VkIGZvciBhIG1vbnRoLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2RhbmdlcicsIHRleHQ6ICdDb3VsZCBub3QgcmVhY2ggdGhlIHNlcnZlci4nIH0pO1xuICB1aS5jYWxsb3V0KGNhbGxvdXRzLCB7IHRvbmU6ICdhY2NlbnQnLCBzb2xpZDogdHJ1ZSwgdGV4dDogJ0FuIGFnZW50IGlzIHdhaXRpbmcgb24geW91LicgfSk7XG5cbiAgLy8gQSBzZXR0aW5ncyByb3cncyBjb250cm9sIGFyZWEgbGF5cyBzbWFsbCB0aGluZ3Mgb3V0IHNpZGUgYnkgc2lkZS4gKGB1aS50b29sYmFyYCBpcyBmb3IgY29udHJvbHMuKVxuICBjb25zdCBsYWJlbHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQmFkZ2VzLCBkb3RzLCBjb3VudHMsIGNoaXBzLCBhdmF0YXJzLCBzd2F0Y2hlcyBhbmQgYSBRUiBjb2RlJyk7XG4gIGNvbnN0IHJvdyA9IChuYW1lOiBzdHJpbmcpID0+IG5ldyB1aS5zZXR0aW5ncy5yb3cobGFiZWxzKS5zZXROYW1lKG5hbWUpLmNvbnRyb2xFbDtcbiAgdWkuc2V0dGluZ3MudGlwKG5ldyB1aS5zZXR0aW5ncy5yb3cobGFiZWxzKS5zZXROYW1lKCdSb3cgd2l0aCBhIHRpcCcpLnNldERlc2MoJ09ubHkgdGhlIHNob3J0IGxpbmUgc2hvd3MuJykubmFtZUVsLCAnTG9uZyBkZXRhaWwgZ29lcyBpbiB0aGlzIGluZm8gaWNvbi4nKTtcbiAgY29uc3QgYmFkZ2VzID0gcm93KCdCYWRnZXMnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5iYWRnZShiYWRnZXMsIHRvbmUsIHRvbmUpO1xuICBjb25zdCBkb3RzID0gcm93KCdTdGF0dXMgZG90cycpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLnN0YXR1c0RvdChkb3RzLCB0b25lLCB0b25lKTtcbiAgdWkuc3RhdHVzRG90KGRvdHMsICd3YXJuaW5nJywgJ1dhaXRpbmcgZm9yIHlvdScsIHsgcHVsc2U6IHRydWUgfSk7XG4gIGNvbnN0IHdvcmRzID0gcm93KCdTdGF0dXMgdGV4dCcpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLnN0YXR1c1RleHQod29yZHMsIHRvbmUsIHRvbmUpO1xuICBjb25zdCBjb3VudHMgPSByb3coJ0NvdW50cycpO1xuICB1aS5jb3VudEJhZGdlKGNvdW50cywgMywgeyBsYWJlbDogJ3VucmVhZCcgfSk7XG4gIHVpLmNvdW50QmFkZ2UoY291bnRzLCAxMiwgeyBsYWJlbDogJ3dhaXRpbmcnLCB0b25lOiAnZGFuZ2VyJywgaWNvbjogJ2NpcmNsZS1oZWxwJyB9KTtcbiAgY29uc3QgY2hpcHMgPSByb3coJ0NoaXBzJyk7XG4gIHVpLmNoaXAoY2hpcHMsICdwcm9qZWN0Jyk7XG4gIHVpLmNoaXAoY2hpcHMsICdkcmFmdCcsIHsgdG9uZTogJ2FjY2VudCcsIG9uUmVtb3ZlOiAoKSA9PiB7fSB9KTtcbiAgdWkuY2hpcChjaGlwcywgJ2Jyb2tlbicsIHsgdG9uZTogJ2RhbmdlcicgfSk7XG4gIGNvbnN0IHBlb3BsZSA9IHJvdygnQXZhdGFycycpO1xuICBmb3IgKGNvbnN0IHNpemUgb2YgWydzbWFsbCcsICdtZWRpdW0nLCAnbGFyZ2UnXSBhcyBjb25zdCkgdWkuYXZhdGFyKHBlb3BsZSwgeyB0ZXh0OiAnQWRhIExvdmVsYWNlJywgc2l6ZSB9KTtcbiAgdWkuYXZhdGFyKHBlb3BsZSwgeyB0ZXh0OiAnKzMnIH0pO1xuICBjb25zdCB2YWx1ZXMgPSByb3coJ1N3YXRjaGVzJyk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ2NvbG9yJywgdmFsdWU6ICd2YXIoLS1pbnRlcmFjdGl2ZS1hY2NlbnQpJywgbGFiZWw6ICctLWludGVyYWN0aXZlLWFjY2VudCcgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3JhZGl1cycsIHZhbHVlOiAndmFyKC0tcmFkaXVzLW0pJywgbGFiZWw6ICctLXJhZGl1cy1tJyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnc2hhZG93JywgdmFsdWU6ICd2YXIoLS1zaGFkb3ctcyknLCBsYWJlbDogJy0tc2hhZG93LXMnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdzaXplJywgdmFsdWU6ICd2YXIoLS1zaXplLTQtNiknLCBsYWJlbDogJy0tc2l6ZS00LTYnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdmb250LWZhbWlseScsIHZhbHVlOiAndmFyKC0tZm9udC1tb25vc3BhY2UpJywgbGFiZWw6ICctLWZvbnQtbW9ub3NwYWNlJyB9KTtcbiAgLy8gQSBIZWxlbml0ZSBmcm9tIGJlZm9yZSB0aGlzIHBhcnQgZG9lcyBub3QgaGF2ZSBpdC5cbiAgaWYgKHVpLnFyQ29kZSkgdWkucXJDb2RlKHJvdygnUVIgY29kZScpLCB7IHRleHQ6ICdodHRwczovL2hlbGVuaXRlLmFwcCcsIGxhYmVsOiAnT3BlbiBoZWxlbml0ZS5hcHAgb24geW91ciBwaG9uZScgfSk7XG5cbiAgY29uc3QgcmVhZGluZ3MgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTWV0ZXJzJyk7XG4gIC8vIE9uZSB0byBhIHJvdywgc28gdGhhdCB0aGV5IGZpdCBpbiBhIG5hcnJvdyBwYW5lLlxuICBjb25zdCBpbmxpbmUgPSAobmFtZTogc3RyaW5nKSA9PiBuZXcgdWkuc2V0dGluZ3Mucm93KHJlYWRpbmdzKS5zZXROYW1lKG5hbWUpLmNvbnRyb2xFbDtcbiAgdWkubWV0ZXIoaW5saW5lKCdJbmxpbmUnKSwgeyBsYWJlbDogJ1N0b3JhZ2UnLCB2YWx1ZTogMzAsIHRleHQ6ICczMCUnLCB0b25lOiAnc3VjY2VzcycgfSk7XG4gIHVpLm1ldGVyKGlubGluZSgnSW5saW5lLCBuZWFybHkgZnVsbCcpLCB7IGxhYmVsOiAnUXVvdGEnLCB2YWx1ZTogNzUsIHRleHQ6ICc3NSUnLCB0b25lOiAnd2FybmluZycgfSk7XG4gIHVpLm1ldGVyKHJlYWRpbmdzLCB7IGxheW91dDogJ3N0YWNrZWQnLCBsYWJlbDogJ01vbnRobHkgYnVkZ2V0JywgdmFsdWU6IDk2LCB0ZXh0OiAnJDQ4IG9mICQ1MCcsIHN1YjogJ3Jlc2V0cyBpbiAzIGRheXMnLCB0b25lOiAnZGFuZ2VyJyB9KTtcblxuICBjb25zdCBhZGRlZCA9IFsyLCA1LCAzLCAwLCA2LCA4LCA0LCA3LCAxLCA5XS5tYXAoKHZhbHVlLCBpKSA9PiAoeyBkYXk6IGBOb3YgJHtpICsgMTJ9YCwgdmFsdWUgfSkpO1xuICBjb25zdCBjaGFydCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCYXIgY2hhcnQnKTtcbiAgdWkuYmFyQ2hhcnQoY2hhcnQsIHtcbiAgICBsYWJlbDogJ0l0ZW1zIGFkZGVkIHBlciBkYXknLFxuICAgIGJ1Y2tldHM6IGFkZGVkLm1hcCgoeyBkYXksIHZhbHVlIH0pID0+ICh7IGtleTogZGF5LCB2YWx1ZSwgdGl0bGU6IGAke2RheX06ICR7Y291bnQodmFsdWUsICdpdGVtJyl9YCB9KSksXG4gIH0pO1xuICAvLyBBIGNoYXJ0IGlzIHJlYWQgYXMgb25lIGltYWdlOiBwdXQgdGhlIGZpZ3VyZXMgdGhhdCBtYXR0ZXIgaW4gdGV4dCBiZXNpZGUgaXQuXG4gIGNvbnN0IG1vc3QgPSBhZGRlZC5yZWR1Y2UoKGEsIGIpID0+IChiLnZhbHVlID4gYS52YWx1ZSA/IGIgOiBhKSk7XG4gIGNvbnN0IHRvdGFsID0gYWRkZWQucmVkdWNlKChzdW0sIGQpID0+IHN1bSArIGQudmFsdWUsIDApO1xuICB1aS5zdGF0dXNUZXh0KGNoYXJ0LCBgJHtjb3VudCh0b3RhbCwgJ2l0ZW0nKX0gYWRkZWQ7IHRoZSBtb3N0LCAke21vc3QudmFsdWV9LCBvbiAke21vc3QuZGF5fS5gKTtcblxuICBjb25zdCB3YWl0aW5nID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xvYWRpbmcnKTtcbiAgdWkubG9hZGluZ1N0YXRlKHdhaXRpbmcsICdMb2FkaW5nIGl0ZW1zXHUyMDI2Jyk7XG4gIHVpLmxvYWRpbmdTdGF0ZSh3YWl0aW5nLCAnSW1wb3J0aW5nJywgeyBwcm9ncmVzczogMC40IH0pO1xuICAvLyBBIHZpZXcgdGhhdCByZWRyYXdzIHdoaWxlIGl0IHdhaXRzIGtlZXBzIG9uZSBsaW5lLCBzbyB0aGUgZGVsYXkgYmVmb3JlIGl0IHNob3dzIGlzIG5vdCBzdGFydGVkIGFnYWluLlxuICB1aS5sb2FkaW5nTGluZSgpLmRyYXcod2FpdGluZywgJ1JlYWRpbmcgaXRlbXNcdTIwMjYnKTtcblxuICB1aS5lbXB0eVN0YXRlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdFbXB0eSBzdGF0ZScpLCAnTm8gaXRlbXMgeWV0LicpO1xuICB1aS5lcnJvclN0YXRlKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdFcnJvciBzdGF0ZScpLCAnQ291bGQgbm90IGxvYWQgdGhlIGl0ZW1zLicsICgpID0+IHZvaWQgdWkubm90aWNlKCdUcnlpbmcgYWdhaW4uJykpO1xuICBjb25zdCBzbWFsbCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdJbmxpbmUgc3RhdGVzLCBmb3IgYSBzZXR0aW5ncyBsaXN0Jyk7XG4gIHVpLmVtcHR5U3RhdGUoc21hbGwsICdObyBhY2NvdW50cyB5ZXQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgdWkuZXJyb3JTdGF0ZShzbWFsbCwgJ0NvdWxkIG5vdCBjb25uZWN0LicsICgpID0+IHt9LCB7IHZhcmlhbnQ6ICdpbmxpbmUnLCByZXRyeUxhYmVsOiAnUmVjb25uZWN0JyB9KTtcbn1cbiJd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LE1BQU8sRUFBRSxLQUFLLElBQUksT0FBTztBQUFBLElBQ3RDLENBQUM7QUFDRCxRQUFJLFNBQVMsS0FBTTtBQUNuQixTQUFLLE9BQU8sS0FBSyxLQUFLO0FBQ3RCLFVBQU0sS0FBSyxLQUFLO0FBQUEsRUFDbEI7QUFBQSxFQUVBLE1BQU0sT0FBTyxNQUEyQjtBQUN0QyxTQUFLLEtBQUssUUFBUSxLQUFLLEtBQUssTUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU8sS0FBSyxFQUFFO0FBQ2hFLFVBQU0sS0FBSyxLQUFLO0FBQ2hCLHlCQUFHLE9BQU8sV0FBVyxLQUFLLElBQUksSUFBSSxFQUFFLE1BQU0sVUFBVSxDQUFDO0FBQUEsRUFDdkQ7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImNvdW50IiwgImNhcmQiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAibmFtZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
