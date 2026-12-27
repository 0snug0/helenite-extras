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
    panelSize: s.panelSize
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
    new import_helenite2.ui.settings.row(items).setName("Two-line rows").setDesc("Show details under each item.").addToggle((t) => t.setValue(plugin.data.density === "detailed").onChange((on) => {
      plugin.data.density = on ? "detailed" : "compact";
      void plugin.save();
    }));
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
    import_helenite2.ui.settings.scopeBar(el, { editingDefaults: false, onChange: () => {
    } });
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
  import_helenite4.ui.codeBlock(import_helenite4.ui.settings.section(el, "Code block"), "const card = ui.card(el, { title: 'Reading list', icon: 'file-text' });\nui.statusText(card.body, 'Synced a minute ago', 'success');", { label: "Card code" });
  import_helenite4.ui.diff(import_helenite4.ui.settings.section(el, "Changed lines"), [
    { kind: "gap", count: 4 },
    { kind: "same", text: "## Reading list" },
    { kind: "removed", text: "Two notes to read." },
    { kind: "added", text: "Three notes to read." }
  ], { label: "Changes to the reading list" });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9pdGVtLXBhcnRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy9ib2FyZC50cyIsICIuLi9zcmMvcGFnZXMvY2FyZHMudHMiLCAiLi4vc3JjL3BhZ2VzL2RpYWxvZ3MudHMiLCAiLi4vc3JjL3BhZ2VzL2Zsb2F0aW5nLnRzIiwgIi4uL3NyYy9wYWdlcy9pbnB1dHMudHMiLCAiLi4vc3JjL3BhZ2VzL2l0ZW1zLnRzIiwgIi4uL3NyYy9wYWdlcy9zdGF0dXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNhbXBsZSBwbHVnaW4gZm9yIEhlbGVuaXRlJ3MgZGVzaWduIHN5c3RlbSAoYGltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnYCkuIFJlYWQgZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCBmaXJzdC5cbi8vIEl0IHNob3dzIGV2ZXJ5IHBhcnQsIGFuZCBpdCBoYXMgbm8gc3R5bGVzaGVldDogdGhlIHBhcnRzIGJyaW5nIHRoZSBsb29rLCBpbiBsaWdodCBhbmQgZGFyaywgd2l0aCBldmVyeSB0aGVtZS5cbi8vIEl0IGlzIG5vdCBhIGNvcmUgcGx1Z2luIGFuZCBpcyBub3QgZW5hYmxlZCBieSBkZWZhdWx0LiBCdWlsZCBpdCB3aXRoIGBub2RlIHNjcmlwdHMvYnVpbGQtcGx1Z2luLm1qcyBzYW1wbGUtZGVzaWduLXN5c3RlbWAuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG4vLyBJbXBvcnRlZCBzdGF0aWNhbGx5IGJlY2F1c2UgdGhpcyBwbHVnaW4gaXMgSGVsZW5pdGUtb25seS4gQSBwbHVnaW4gdGhhdCBhbHNvIHJ1bnMgaW4gT2JzaWRpYW4gbXVzdCBndWFyZCB0aGUgcmVxdWlyZVxuLy8gKHNlZSBcIlBsdWdpbnMgdGhhdCBydW4gaW4gT2JzaWRpYW4gdG9vXCIgaW4gZG9jcy9kZXNpZ24tc3lzdGVtL1JFQURNRS5tZCkuXG5pbXBvcnQgeyB1aSwgdHlwZSBDb3VudEJhZGdlSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQsIHJlYWREYXRhLCB0eXBlIERhdGEsIHR5cGUgSXRlbSwgdHlwZSBLaW5kLCB0eXBlIFN0YXR1cyB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBTYW1wbGVTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBTYW1wbGVWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkYXRhOiBEYXRhID0gcmVhZERhdGEobnVsbCk7XG4gIHByaXZhdGUgc3RhdHVzOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNvdW50OiBDb3VudEJhZGdlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YSA9IHJlYWREYXRhKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZikgPT4gbmV3IFNhbXBsZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgU2FtcGxlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbigncGx1cycsICdBZGQgaXRlbScsICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignY29tcG9uZW50JywgJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmNvdW50ID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbGFiZWw6ICdvcGVuIGl0ZW1zJyB9KTtcbiAgICAvLyBTdGF0dXMgdGV4dCBpbiBhIHN0YXR1cyBiYXIgaXRlbSB0YWtlcyB0aGUgYmFyJ3Mgc2l6ZSBieSBpdHNlbGYuXG4gICAgdGhpcy5zdGF0dXMgPSB1aS5zdGF0dXNUZXh0KHRoaXMuYWRkU3RhdHVzQmFySXRlbSgpLCAnJyk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzaG93LXBhcnRzJywgbmFtZTogJ1Nob3cgZGVzaWduLXN5c3RlbSBwYXJ0cycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2FkZC1pdGVtJywgbmFtZTogJ0FkZCBpdGVtJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5hZGRJdGVtKCkgfSk7XG4gICAgdGhpcy5zaG93Q291bnRzKCk7XG4gIH1cblxuICAvKiogU2F2ZXMsIHRoZW4gcmVkcmF3cyBldmVyeXRoaW5nIHRoYXQgc2hvd3MgdGhlIGl0ZW1zLiAqL1xuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5kYXRhKTtcbiAgICB0aGlzLnNob3dDb3VudHMoKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSB7XG4gICAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2FtcGxlVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dDb3VudHMoKTogdm9pZCB7XG4gICAgY29uc3Qgb3BlbiA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuc3RhdHVzICE9PSAnZG9uZScpLmxlbmd0aDtcbiAgICB0aGlzLmNvdW50Py5zZXQob3Blbik7XG4gICAgdGhpcy5zdGF0dXM/LnNldFRleHQoY291bnQob3BlbiwgJ29wZW4gaXRlbScpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZiA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBpZiAoIWxlYWYpIHtcbiAgICAgIGxlYWYgPSB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIH1cbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBUaGUgcmliYm9uIGljb246IGEgZm9ybSBtb2RhbCwgdGhlbiBhIG5vdGljZSB0aGF0IGVjaG9lcyB0aGUgdmFsdWVzLiAqL1xuICBhc3luYyBhZGRJdGVtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHZhbHVlcyA9IGF3YWl0IHVpLmZvcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQWRkIGl0ZW0nLFxuICAgICAgYWN0aW9uOiAnQWRkJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAnbmFtZScsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdOYW1lJywgcGxhY2Vob2xkZXI6ICdJdGVtIG5hbWUnIH0sXG4gICAgICAgIHsgaWQ6ICdraW5kJywga2luZDogJ3NlbGVjdCcsIGxhYmVsOiAnS2luZCcsIHZhbHVlOiAnbm90ZScsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIGxhYmVsOiAnTm90ZScgfSwgeyB2YWx1ZTogJ2xpbmsnLCBsYWJlbDogJ0xpbmsnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdwaW5uZWQnLCBraW5kOiAnY2hlY2tib3gnLCBsYWJlbDogJ1BpbiBpdCcsIGRldGFpbDogJ01hcmtzIGl0IGluIHRoZSBsaXN0cycsIHZhbHVlOiBmYWxzZSB9LFxuICAgICAgXSxcbiAgICB9KTtcbiAgICBpZiAoIXZhbHVlcykgcmV0dXJuO1xuICAgIGNvbnN0IG5hbWUgPSBTdHJpbmcodmFsdWVzLm5hbWUpLnRyaW0oKSB8fCAnVW50aXRsZWQnO1xuICAgIGNvbnN0IHBpbm5lZCA9IHZhbHVlcy5waW5uZWQgPT09IHRydWU7XG4gICAgdGhpcy5kYXRhLml0ZW1zLnB1c2goeyBpZDogU3RyaW5nKERhdGUubm93KCkpLCBuYW1lLCBraW5kOiB2YWx1ZXMua2luZCBhcyBLaW5kLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkIH0pO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgQWRkZWQgJHtuYW1lfSAoJHt2YWx1ZXMua2luZH0ke3Bpbm5lZCA/ICcsIHBpbm5lZCcgOiAnJ30pYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gIH1cblxuICBhc3luYyBtb3ZlKGlkOiBzdHJpbmcsIHN0YXR1czogU3RhdHVzLCBpbmRleD86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLmRhdGEuaXRlbXMuZmluZCgoaSkgPT4gaS5pZCA9PT0gaWQpO1xuICAgIGlmICghaXRlbSkgcmV0dXJuO1xuICAgIGNvbnN0IHJlc3QgPSB0aGlzLmRhdGEuaXRlbXMuZmlsdGVyKChpKSA9PiBpICE9PSBpdGVtKTtcbiAgICBpdGVtLnN0YXR1cyA9IHN0YXR1cztcbiAgICAvLyBgaW5kZXhgIGlzIHRoZSBwbGFjZSBhbW9uZyB0aGUgbGFuZSdzIG90aGVyIGl0ZW1zOyB3aXRob3V0IG9uZSB0aGUgaXRlbSBnb2VzIGxhc3QuXG4gICAgY29uc3QgYmVmb3JlID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHVuZGVmaW5lZCA6IHJlc3QuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzKVtpbmRleF07XG4gICAgcmVzdC5zcGxpY2UoYmVmb3JlID8gcmVzdC5pbmRleE9mKGJlZm9yZSkgOiByZXN0Lmxlbmd0aCwgMCwgaXRlbSk7XG4gICAgdGhpcy5kYXRhLml0ZW1zID0gcmVzdDtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlbmFtZShpdGVtOiBJdGVtKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdSZW5hbWUgaXRlbScsIGxhYmVsOiAnTmFtZScsIHZhbHVlOiBpdGVtLm5hbWUsIGFjdGlvbjogJ1JlbmFtZScsXG4gICAgICB2YWxpZGF0ZTogKHYpID0+ICh2LnRyaW0oKSA/IG51bGwgOiAnRW50ZXIgYSBuYW1lLicpLFxuICAgIH0pO1xuICAgIGlmIChuYW1lID09PSBudWxsKSByZXR1cm47XG4gICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICBhc3luYyByZW1vdmUoaXRlbTogSXRlbSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZGF0YS5pdGVtcyA9IHRoaXMuZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkuaWQgIT09IGl0ZW0uaWQpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZSgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke2l0ZW0ubmFtZX1gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhLiBUaGUgc2FtcGxlIGtlZXBzIGEgc21hbGwgbGlzdCBvZiBpdGVtcyBzbyBldmVyeSBwYXJ0IGhhcyBzb21ldGhpbmcgcmVhbCB0byBzaG93LlxuaW1wb3J0IHR5cGUgeyBGbG9hdGluZ1NpemUsIFZhdWx0U2NvcGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCB0eXBlIFN0YXR1cyA9ICd0b2RvJyB8ICdkb2luZycgfCAnZG9uZSc7XG5leHBvcnQgdHlwZSBLaW5kID0gJ25vdGUnIHwgJ2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEl0ZW0ge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIGtpbmQ6IEtpbmQ7XG4gIHN0YXR1czogU3RhdHVzO1xuICBwaW5uZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIGl0ZW1zOiBJdGVtW107XG4gIGRlbnNpdHk6ICdjb21wYWN0JyB8ICdkZXRhaWxlZCc7XG4gIHNjb3BlOiBWYXVsdFNjb3BlO1xuICAvKiogVGhlIGZsb2F0aW5nIHBhbmVsJ3Mgc2l6ZSwgb25jZSB0aGUgdXNlciBjaGFuZ2VkIGl0LiAqL1xuICBwYW5lbFNpemU/OiBGbG9hdGluZ1NpemU7XG59XG5cbmV4cG9ydCBjb25zdCBTVEFUVVNFUzogeyBpZDogU3RhdHVzOyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdkZWZhdWx0JyB8ICdhY2NlbnQnIHwgJ3N1Y2Nlc3MnIH1bXSA9IFtcbiAgeyBpZDogJ3RvZG8nLCB0ZXh0OiAnVG8gZG8nLCB0b25lOiAnZGVmYXVsdCcgfSxcbiAgeyBpZDogJ2RvaW5nJywgdGV4dDogJ0RvaW5nJywgdG9uZTogJ2FjY2VudCcgfSxcbiAgeyBpZDogJ2RvbmUnLCB0ZXh0OiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9LFxuXTtcblxuLyoqIFwiMSBpdGVtXCIsIFwiMiBpdGVtc1wiLiAqL1xuZXhwb3J0IGNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgbm91bjogc3RyaW5nKSA9PiBgJHtufSAke25vdW59JHtuID09PSAxID8gJycgOiAncyd9YDtcblxuZXhwb3J0IGNvbnN0IHN0YXR1c09mID0gKGl0ZW06IEl0ZW0pID0+IFNUQVRVU0VTLmZpbmQoKHMpID0+IHMuaWQgPT09IGl0ZW0uc3RhdHVzKSA/PyBTVEFUVVNFU1swXTtcblxuY29uc3QgU0VFRDogSXRlbVtdID0gW1xuICB7IGlkOiAnMScsIG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBraW5kOiAnbm90ZScsIHN0YXR1czogJ2RvaW5nJywgcGlubmVkOiB0cnVlIH0sXG4gIHsgaWQ6ICcyJywgbmFtZTogJ0Rlc2lnbiByZWZlcmVuY2VzJywga2luZDogJ2xpbmsnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnMycsIG5hbWU6ICdXZWVrbHkgcmV2aWV3Jywga2luZDogJ25vdGUnLCBzdGF0dXM6ICd0b2RvJywgcGlubmVkOiBmYWxzZSB9LFxuICB7IGlkOiAnNCcsIG5hbWU6ICdSZWxlYXNlIGNoZWNrbGlzdCcsIGtpbmQ6ICdub3RlJywgc3RhdHVzOiAnZG9uZScsIHBpbm5lZDogZmFsc2UgfSxcbl07XG5cbi8qKiBGaWxscyBpbiB3aGF0IHNhdmVkIGRhdGEgbGFja3MgKGFuIGl0ZW0gc2F2ZWQgYmVmb3JlIGl0IGhhZCBhIHN0YXR1cykuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZERhdGEoc2F2ZWQ6IHVua25vd24pOiBEYXRhIHtcbiAgY29uc3QgcyA9IChzYXZlZCA/PyB7fSkgYXMgUGFydGlhbDxEYXRhPjtcbiAgY29uc3QgaXRlbXMgPSBzLml0ZW1zID8/IFNFRUQ7XG4gIHJldHVybiB7XG4gICAgaXRlbXM6IGl0ZW1zLm1hcCgoaSkgPT4gKHsgLi4uaSwgc3RhdHVzOiBpLnN0YXR1cyA/PyAndG9kbycsIHBpbm5lZDogaS5waW5uZWQgPz8gZmFsc2UgfSkpLFxuICAgIGRlbnNpdHk6IHMuZGVuc2l0eSA/PyAnZGV0YWlsZWQnLFxuICAgIHNjb3BlOiBzLnNjb3BlID8/ICdhbGwnLFxuICAgIHBhbmVsU2l6ZTogcy5wYW5lbFNpemUsXG4gIH07XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogZXZlcnkgYHVpLnNldHRpbmdzYCBwYXJ0LlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGNvdW50IH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1UYWJsZSB9IGZyb20gJy4vaXRlbS1wYXJ0cyc7XG5pbXBvcnQgdHlwZSBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNsYXNzIFNhbXBsZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGl0ZW1zID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0l0ZW1zJyk7XG4gICAgY29uc3QgbWFuYWdlID0gdWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdNYW5hZ2UgaXRlbXMnLFxuICAgICAgZGVzYzogY291bnQocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoLCAnaXRlbScpLFxuICAgICAgdGl0bGU6ICdJdGVtcycsXG4gICAgICAvLyBUaGUgdGFiIHN0YXlzIGRyYXduIHVuZGVyIHRoZSBzdWItcGFnZSwgc28gYSBjaGFuZ2UgdGhlcmUgdXBkYXRlcyB0aGlzIHJvdyB0b28uXG4gICAgICByZW5kZXI6IChwYWdlKSA9PiB0aGlzLnJlbmRlckl0ZW1zKHBhZ2UsICgpID0+IG1hbmFnZS5zZXREZXNjKGNvdW50KHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCwgJ2l0ZW0nKSkpLFxuICAgIH0pO1xuICAgIHVpLnNldHRpbmdzLnN1bW1hcnlSb3coaXRlbXMsIHtcbiAgICAgIG5hbWU6ICdBYm91dCB0aGlzIHNhbXBsZScsIGRlc2M6ICdXaGVyZSB0byBzZWUgZXZlcnkgcGFydC4nLCBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gdWkuc2V0dGluZ3Mub3BlblN1YnBhZ2UodGhpcy5hcHAsICdBYm91dCB0aGlzIHNhbXBsZScsIChwYWdlKSA9PiB7XG4gICAgICAgIHVpLmNhbGxvdXQocGFnZSwgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdUaGUgY29tcG9uZW50IHJpYmJvbiBpY29uLCBvciB0aGUgY29tbWFuZCBcdTIwMUNTaG93IGRlc2lnbi1zeXN0ZW0gcGFydHNcdTIwMUQsIG9wZW5zIGEgdGFiIHdpdGggZXZlcnkgcGFydC4nIH0pO1xuICAgICAgfSksXG4gICAgfSk7XG4gICAgbmV3IHVpLnNldHRpbmdzLnJvdyhpdGVtcylcbiAgICAgIC5zZXROYW1lKCdUd28tbGluZSByb3dzJylcbiAgICAgIC5zZXREZXNjKCdTaG93IGRldGFpbHMgdW5kZXIgZWFjaCBpdGVtLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKHBsdWdpbi5kYXRhLmRlbnNpdHkgPT09ICdkZXRhaWxlZCcpLm9uQ2hhbmdlKChvbikgPT4ge1xuICAgICAgICBwbHVnaW4uZGF0YS5kZW5zaXR5ID0gb24gPyAnZGV0YWlsZWQnIDogJ2NvbXBhY3QnO1xuICAgICAgICB2b2lkIHBsdWdpbi5zYXZlKCk7XG4gICAgICB9KSk7XG4gICAgbmV3IHVpLnNldHRpbmdzLnJvdyhpdGVtcylcbiAgICAgIC5zZXROYW1lKCdTeW5jJylcbiAgICAgIC5zZXREZXNjKCdOb3QgYXZhaWxhYmxlIGluIHRoaXMgc2FtcGxlLicpXG4gICAgICAuYWRkRHJvcGRvd24oKGQpID0+IGQuYWRkT3B0aW9uKCdvZmYnLCAnT2ZmJykpXG4gICAgICAuc2V0RGlzYWJsZWQodHJ1ZSk7XG5cbiAgICBjb25zdCBhY2Nlc3MgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQWNjZXNzJywgeyBkZXNjOiAnRGVtbyB2YWx1ZXM6IG5vdGhpbmcgaXMgc2hhcmVkLicgfSk7XG4gICAgY29uc3QgY2FyZCA9IHVpLnNldHRpbmdzLmNhcmQoYWNjZXNzLCB7IG5hbWU6ICdJdGVtIHN5bmMnLCBkZXNjOiAnc2FtcGxlJywgaWNvbjogJ3JlZnJlc2gtY3cnLCBzdGF0dXM6IHsgdGV4dDogJ05vdCBjb25uZWN0ZWQnLCB0b25lOiAnd2FybmluZycgfSB9KTtcbiAgICB1aS5hY3Rpb24oY2FyZC5oZWFkLmNvbnRyb2xFbCwgJ3JlY29ubmVjdCcsIHsgb25DbGljazogKCkgPT4gY2FyZC5zZXRTdGF0dXMoeyB0ZXh0OiAnQ29ubmVjdGVkJywgdG9uZTogJ3N1Y2Nlc3MnIH0pIH0pO1xuICAgIHVpLnNldHRpbmdzLnZhdWx0U2NvcGUoY2FyZC5ib2R5LCB7XG4gICAgICB2YWx1ZTogcGx1Z2luLmRhdGEuc2NvcGUsXG4gICAgICB2YXVsdHM6IFt7IGlkOiAnd29yaycsIG5hbWU6ICdXb3JrJyB9LCB7IGlkOiAnbm90ZXMnLCBuYW1lOiAnTm90ZXMnIH0sIHsgaWQ6ICdvbGQnLCBuYW1lOiAnQXJjaGl2ZScsIGRpc2FibGVkOiAnQ2xvc2VkIHByb2plY3QnIH1dLFxuICAgICAgY29uZmlybUFsbDogKCkgPT4gdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogJ0FsbG93IGFsbCBwcm9qZWN0cycsIG1lc3NhZ2U6ICdMZXQgZXZlcnkgcHJvamVjdCB1c2UgaXRlbSBzeW5jPycsIGFjdGlvbjogJ0FsbG93IGFsbCcgfSksXG4gICAgICBvbkNoYW5nZTogKHNjb3BlKSA9PiB7XG4gICAgICAgIHBsdWdpbi5kYXRhLnNjb3BlID0gc2NvcGU7XG4gICAgICAgIHZvaWQgcGx1Z2luLnNhdmUoKTtcbiAgICAgIH0sXG4gICAgfSk7XG5cbiAgICB0aGlzLnJlbmRlclByb2plY3RzKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdQcm9qZWN0cycsIHsgZGVzYzogJ0RlbW8gdmFsdWVzOiBub3RoaW5nIGlzIHNhdmVkLicgfSkpO1xuXG4gICAgLy8gRG8gbm90IGNvcHkgdGhpczogdGhlIGJhciBpcyByZXRpcmVkLiBUaGUgbGluZSBnb2VzIG9uY2UgdGhlIEhlbGVuaXRlIHRoYXQgZHJhd3Mgbm90aGluZyBmb3IgaXQgaXMgb3V0IChIRUxFTklURS03OTApLlxuICAgIC8vIGhlbC1pZ25vcmUgcHJvamVjdHM6IHRlc3RzIG9mIHRoZSBIZWxlbml0ZSBiZWZvcmUgdGhhdCBvbmUgc3RpbGwgbG9vayBmb3IgdGhlIGJhclxuICAgIHVpLnNldHRpbmdzLnNjb3BlQmFyKGVsLCB7IGVkaXRpbmdEZWZhdWx0czogZmFsc2UsIG9uQ2hhbmdlOiAoKSA9PiB7fSB9KTtcbiAgfVxuXG4gIC8qKiBUaGUgdHdvIHBhcnRzIHRoYXQgc2F5IHdoaWNoIHByb2plY3QuIGA/LmA6IGEgSGVsZW5pdGUgZnJvbSBiZWZvcmUgRGVjZW1iZXIgMjAyNiBkb2VzIG5vdCBoYXZlIHRoZW0uICovXG4gIHByaXZhdGUgcmVuZGVyUHJvamVjdHMocm93czogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBmaWx0ZXIgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHJvd3MpLnNldE5hbWUoJ1Byb2plY3QgZmlsdGVyJykuc2V0RGVzYygnRmlyc3QgaW4gdGhlIGhlYWRlciBvZiBhIHBhZ2UgdGhhdCBob2xkcyBtb3JlIHRoYW4gb25lIHByb2plY3QuJyk7XG4gICAgY29uc3QgZHJhd0ZpbHRlciA9ICh2YWx1ZTogJ3RoaXMnIHwgJ2FsbCcpOiB2b2lkID0+IHtcbiAgICAgIGZpbHRlci5jb250cm9sRWwuZW1wdHkoKTtcbiAgICAgIHVpLnByb2plY3RGaWx0ZXI/LihmaWx0ZXIuY29udHJvbEVsLCB7IHByb2plY3Q6ICdHYXJkZW4nLCB2YWx1ZSwgb25DaGFuZ2U6IGRyYXdGaWx0ZXIgfSk7XG4gICAgfTtcbiAgICBkcmF3RmlsdGVyKCd0aGlzJyk7XG5cbiAgICAvLyBBIHBsdWdpbidzIG93biBzZXR0aW5ncyBuZWVkIG5vIGNvZGUgZm9yIHRoaXM6IHRhZyB0aGVpciBrZXlzIGluIHRoZSBtYW5pZmVzdCdzIGBoZWxlbml0ZS5zZXR0aW5nc2AuXG4gICAgY29uc3Qgc29ydCA9IG5ldyB1aS5zZXR0aW5ncy5yb3cocm93cylcbiAgICAgIC5zZXROYW1lKCdTb3J0IGJ5JylcbiAgICAgIC5zZXREZXNjKCdUaGUgZm9sZGVyIGljb24gc2V0cyB0aGlzIHJvdyBmb3Igb25lIHByb2plY3Qgb25seS4nKVxuICAgICAgLmFkZERyb3Bkb3duKChkKSA9PiBkLmFkZE9wdGlvbnMoeyBuYW1lOiAnTmFtZScsIGR1ZTogJ0R1ZSBkYXRlJyB9KSk7XG4gICAgY29uc3QgaGVyZSA9IHVpLnNldHRpbmdzLm9ubHlIZXJlPy4oc29ydCwgeyBwcm9qZWN0OiAnR2FyZGVuJywgb246IHRydWUsIGFsbDogJ05hbWUnLCBvbkNoYW5nZTogKG9uKSA9PiBoZXJlPy51cGRhdGUoeyBvbiwgYWxsOiAnTmFtZScgfSkgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckl0ZW1zKHBhZ2U6IEhUTUxFbGVtZW50LCBvbkNoYW5nZTogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIC8vIE5vdGhpbmcgZWxzZSByZWRyYXdzIHRoZSB0YWJsZTogYWZ0ZXIgYSBkZWxldGUgaXQgdGFrZXMgdGhlIG5ldyByb3dzLCBhbmQgdGhlIHN1Yi1wYWdlIHN0YXlzIG9wZW4uXG4gICAgY29uc3QgdGFibGUgPSBpdGVtVGFibGUocGFnZSwgdGhpcy5wbHVnaW4sIHRoaXMucGx1Z2luLmRhdGEuaXRlbXMsICgpID0+IHtcbiAgICAgIHRhYmxlLnNldFJvd3ModGhpcy5wbHVnaW4uZGF0YS5pdGVtcyk7XG4gICAgICBvbkNoYW5nZSgpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiLy8gV2hhdCBtb3JlIHRoYW4gb25lIHBhZ2UgZHJhd3MgZm9yIGFuIGl0ZW06IGl0cyB0YWJsZSwgaXRzIG1lbnUgYW5kIGl0cyBkZXRhaWxzIGRpYWxvZy5cbmltcG9ydCB7IHVpLCB0eXBlIE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFNUQVRVU0VTLCBzdGF0dXNPZiwgdHlwZSBJdGVtIH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuL21haW4nO1xuXG4vKiogYG9uUmVtb3ZlZGAgcnVucyBhZnRlciBhIGRlbGV0ZSwgZm9yIGEgdGFibGUgdGhhdCBub3RoaW5nIGVsc2UgcmVkcmF3cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpdGVtVGFibGUoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgcm93czogSXRlbVtdLCBvblJlbW92ZWQ/OiAoKSA9PiB2b2lkKSB7XG4gIHJldHVybiB1aS50YWJsZTxJdGVtPihlbCwge1xuICAgIGNvbHVtbnM6IFtcbiAgICAgIHsga2V5OiAnbmFtZScsIHRpdGxlOiAnTmFtZScsIGNlbGw6IChyKSA9PiByLm5hbWUgfSxcbiAgICAgIHsga2V5OiAna2luZCcsIHRpdGxlOiAnS2luZCcsIGZpdDogdHJ1ZSwgY2VsbDogKHIsIHRkKSA9PiB2b2lkIHVpLmJhZGdlKHRkLCByLmtpbmQpIH0sXG4gICAgICB7IGtleTogJ3N0YXR1cycsIHRpdGxlOiAnU3RhdHVzJywgZml0OiB0cnVlLCBjZWxsOiAociwgdGQpID0+IHZvaWQgdWkuc3RhdHVzVGV4dCh0ZCwgc3RhdHVzT2YocikudGV4dCwgc3RhdHVzT2YocikudG9uZSkgfSxcbiAgICBdLFxuICAgIHJvd3MsXG4gICAgZW1wdHk6ICdObyBpdGVtcyB5ZXQuJyxcbiAgICAvLyBgZGVsZXRlYCBhc2tzIGJlZm9yZSBpdCBydW5zLCBuYW1pbmcgdGhlIGl0ZW0uXG4gICAgYWN0aW9uczogKHIsIGNlbGwpID0+IHZvaWQgdWkuYWN0aW9uKGNlbGwsICdkZWxldGUnLCB7XG4gICAgICBhcHA6IHBsdWdpbi5hcHAsIHN1YmplY3Q6IHIubmFtZSxcbiAgICAgIG9uQ2xpY2s6IGFzeW5jICgpID0+IHtcbiAgICAgICAgYXdhaXQgcGx1Z2luLnJlbW92ZShyKTtcbiAgICAgICAgb25SZW1vdmVkPy4oKTtcbiAgICAgIH0sXG4gICAgfSksXG4gIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaXRlbU1lbnUocGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGl0ZW06IEl0ZW0pOiBNZW51SXRlbVNwZWNbXSB7XG4gIHJldHVybiBbXG4gICAgeyB0aXRsZTogJ09wZW4nLCBpY29uOiAncGFuZWwtcmlnaHQtb3BlbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgb3Blbkl0ZW0ocGx1Z2luLCBpdGVtKSB9LFxuICAgIHsgdGl0bGU6ICdSZW5hbWUnLCBpY29uOiAncGVuY2lsJywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4ucmVuYW1lKGl0ZW0pIH0sXG4gICAgJ3NlcGFyYXRvcicsXG4gICAgLi4uU1RBVFVTRVMubWFwKChzKSA9PiAoeyB0aXRsZTogcy50ZXh0LCBjaGVja2VkOiBpdGVtLnN0YXR1cyA9PT0gcy5pZCwgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4ubW92ZShpdGVtLmlkLCBzLmlkKSB9KSksXG4gICAgJ3NlcGFyYXRvcicsXG4gICAge1xuICAgICAgdGl0bGU6ICdEZWxldGUnLCBpY29uOiAndHJhc2gtMicsIGRhbmdlcjogdHJ1ZSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuY29uZmlybShwbHVnaW4uYXBwLCB7XG4gICAgICAgIHRpdGxlOiBgRGVsZXRlICR7aXRlbS5uYW1lfWAsIG1lc3NhZ2U6IGBEZWxldGUgJHtpdGVtLm5hbWV9PyBUaGlzIGNhbm5vdCBiZSB1bmRvbmUuYCwgYWN0aW9uOiAnRGVsZXRlJywgZGFuZ2VyOiB0cnVlLFxuICAgICAgICBvbkNvbmZpcm06ICgpID0+IHBsdWdpbi5yZW1vdmUoaXRlbSksXG4gICAgICB9KSxcbiAgICB9LFxuICBdO1xufVxuXG4vKiogQSBkaWFsb2cgd2l0aCB0aGUgY29udGVudCBvbiB0aGUgbGVmdCBhbmQgaXRzIHByb3BlcnRpZXMgb24gdGhlIHJpZ2h0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG9wZW5JdGVtKHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtOiBJdGVtKTogUHJvbWlzZTx1bmtub3duPiB7XG4gIGxldCBuYW1lID0gaXRlbS5uYW1lO1xuICByZXR1cm4gdWkuZGlhbG9nKHBsdWdpbi5hcHAsIHtcbiAgICB0aXRsZTogJ0VkaXQgaXRlbScsXG4gICAgd2lkdGg6ICd3aWRlJyxcbiAgICByZW5kZXI6IChib2R5LCBjdHgpID0+IHtcbiAgICAgIGNvbnN0IHsgbWFpbiwgc2lkZSB9ID0gY3R4LnNpZGVQYW5lbCgpO1xuICAgICAgdWkudGV4dElucHV0KHVpLmZpZWxkKG1haW4sIHsgbGFiZWw6ICdOYW1lJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7IHZhbHVlOiBuYW1lLCBvbklucHV0OiAodikgPT4gKG5hbWUgPSB2KSB9KTtcbiAgICAgIHVpLmtleVZhbHVlKHNpZGUsIFtcbiAgICAgICAgeyBrZXk6ICdLaW5kJywgdmFsdWU6IGl0ZW0ua2luZCB9LFxuICAgICAgICB7IGtleTogJ1N0YXR1cycsIHZhbHVlOiBzdGF0dXNPZihpdGVtKS50ZXh0IH0sXG4gICAgICAgIHsga2V5OiAnUGlubmVkJywgdmFsdWU6IGl0ZW0ucGlubmVkID8gJ1llcycgOiAnTm8nIH0sXG4gICAgICBdKTtcbiAgICB9LFxuICAgIGFjdGlvbnM6IFt7XG4gICAgICB0ZXh0OiAnU2F2ZScsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogYXN5bmMgKGN0eCkgPT4ge1xuICAgICAgICBpZiAoIW5hbWUudHJpbSgpKSB0aHJvdyBuZXcgRXJyb3IoJ0VudGVyIGEgbmFtZS4nKTtcbiAgICAgICAgaXRlbS5uYW1lID0gbmFtZS50cmltKCk7XG4gICAgICAgIGF3YWl0IHBsdWdpbi5zYXZlKCk7XG4gICAgICAgIGN0eC5jbG9zZShudWxsKTtcbiAgICAgIH0sXG4gICAgfV0sXG4gIH0pO1xufVxuIiwgIi8vIFRoZSBcIkRlc2lnbi1zeXN0ZW0gcGFydHNcIiB0YWI6IGEgcGFuZSBoZWFkZXIsIHRhYnMsIGFuZCBvbmUgcGFnZSBwZXIgdGFiLlxuaW1wb3J0IHsgSXRlbVZpZXcsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpLCB0eXBlIFBhbmVXYXRjaCwgdHlwZSBUYWJzSGFuZGxlIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgeyBkcmF3Qm9hcmQsIGRyYXdCb2FyZExpc3QgfSBmcm9tICcuL3BhZ2VzL2JvYXJkJztcbmltcG9ydCB7IGRyYXdDYXJkcyB9IGZyb20gJy4vcGFnZXMvY2FyZHMnO1xuaW1wb3J0IHsgZHJhd0RpYWxvZ3MgfSBmcm9tICcuL3BhZ2VzL2RpYWxvZ3MnO1xuaW1wb3J0IHsgZHJhd0lucHV0cyB9IGZyb20gJy4vcGFnZXMvaW5wdXRzJztcbmltcG9ydCB7IGRyYXdJdGVtcywgdHlwZSBJdGVtRmlsdGVyIH0gZnJvbSAnLi9wYWdlcy9pdGVtcyc7XG5pbXBvcnQgeyBkcmF3U3RhdHVzIH0gZnJvbSAnLi9wYWdlcy9zdGF0dXMnO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFID0gJ3NhbXBsZS1kZXNpZ24tc3lzdGVtJztcblxuZXhwb3J0IGNvbnN0IFBBR0VTID0gW1xuICB7IGlkOiAnaXRlbXMnLCB0ZXh0OiAnSXRlbXMnIH0sXG4gIHsgaWQ6ICdib2FyZCcsIHRleHQ6ICdCb2FyZCcgfSxcbiAgeyBpZDogJ2lucHV0cycsIHRleHQ6ICdJbnB1dHMnIH0sXG4gIHsgaWQ6ICdzdGF0dXMnLCB0ZXh0OiAnU3RhdHVzJyB9LFxuICB7IGlkOiAnY2FyZHMnLCB0ZXh0OiAnQ2FyZHMnIH0sXG4gIHsgaWQ6ICdkaWFsb2dzJywgdGV4dDogJ0RpYWxvZ3MnIH0sXG5dIGFzIGNvbnN0O1xuXG5leHBvcnQgdHlwZSBQYWdlSWQgPSAodHlwZW9mIFBBR0VTKVtudW1iZXJdWydpZCddO1xuXG5leHBvcnQgY2xhc3MgU2FtcGxlVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcGFnZTogUGFnZUlkID0gJ2l0ZW1zJztcbiAgcHJpdmF0ZSB0YWJzOiBUYWJzSGFuZGxlPFBhZ2VJZD4gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWFkZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ2dpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzdGFsZSA9IGZhbHNlO1xuICAvKiogRnJlZXMgd2hhdCB0aGUgZHJhd24gcGFnZSBob2xkcy4gKi9cbiAgcHJpdmF0ZSBsZWF2ZVBhZ2UgPSAoKSA9PiB7fTtcbiAgLyoqIEtlcHQgaGVyZSBzbyBhIHJlZHJhdyBhZnRlciBhIHNhdmUgZG9lcyBub3QgbG9zZSB0aGUgc2VhcmNoIG9yIHRoZSBsYXlvdXQuICovXG4gIHByaXZhdGUgZmlsdGVyOiBJdGVtRmlsdGVyID0geyBxdWVyeTogJycsIGtpbmQ6ICdhbGwnLCBsYXlvdXQ6ICdsaXN0JyB9O1xuICAvKiogV2hpY2ggcGFuZSB0aGUgdmlldyBpcyBpbjogdGhlIEJvYXJkIHBhZ2UgaXMgYSBsaXN0IGluIGEgc2lkZSBwYW5lbCBvciBhIG5hcnJvdyBwYW5lLiAqL1xuICBwcml2YXRlIHdhdGNoOiBQYW5lV2F0Y2ggfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnRGVzaWduLXN5c3RlbSBwYXJ0cyc7XG4gIH1cblxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdjb21wb25lbnQnO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy50YWJzID0gdWkudGFiczxQYWdlSWQ+KHRoaXMuY29udGVudEVsLCB7XG4gICAgICB0YWJzOiBQQUdFUy5tYXAoKHApID0+ICh7IC4uLnAgfSkpLFxuICAgICAgdmFsdWU6IHRoaXMucGFnZSxcbiAgICAgIG9uU2VsZWN0OiAoaWQpID0+IHtcbiAgICAgICAgdGhpcy5wYWdlID0gaWQ7XG4gICAgICAgIHRoaXMuZHJhd1BhZ2UoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgLy8gT25seSB0aGUgcGFnZSB0aGF0IGhhcyBhIHNlY29uZCBkZXNpZ24gaXMgcmVkcmF3biwgc28gd2hhdCB3YXMgdHlwZWQgb24gYW5vdGhlciBwYWdlIHN0YXlzLlxuICAgIHRoaXMud2F0Y2ggPSB1aS53YXRjaFBhbmUodGhpcy5jb250ZW50RWwsICgpID0+IHtcbiAgICAgIHRoaXMuZHJhZ2dpbmcgPSBmYWxzZTtcbiAgICAgIGlmICh0aGlzLnBhZ2UgPT09ICdib2FyZCcpIHRoaXMuZHJhd1BhZ2UoKTtcbiAgICB9KTtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHRoaXMud2F0Y2g/LnN0b3AoKSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLmxlYXZlUGFnZSgpKTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBDYWxsZWQgYWZ0ZXIgdGhlIHRhYiBpcyBtb3ZlZCwgYW1vbmcgb3RoZXIgcmVzaXplcy4gKi9cbiAgb25SZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy53YXRjaD8ucmVmcmVzaCgpO1xuICB9XG5cbiAgLyoqIFJlZHJhd3Mgd2hhdCBzaG93cyB0aGUgcGx1Z2luJ3MgZGF0YSwgYWZ0ZXIgYSBkcmFnIGlmIG9uZSBpcyB1bmRlciB3YXkuIFRoZSBJbnB1dHMgYW5kIERpYWxvZ3MgcGFnZXMgaG9sZCB3aGF0IHRoZSB1c2VyIHR5cGVkIG9yIG9wZW5lZCwgc28gdGhleSBhcmUgbGVmdCBhbG9uZS4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5kcmFnZ2luZykge1xuICAgICAgdGhpcy5zdGFsZSA9IHRydWU7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZHJhd0hlYWRlcigpO1xuICAgIHRoaXMudGFicz8uc2V0QmFkZ2UoJ2l0ZW1zJywgdGhpcy5wbHVnaW4uZGF0YS5pdGVtcy5sZW5ndGgpO1xuICAgIC8vIFJpZ2h0IGFmdGVyIG9wZW5pbmcgdGhlcmUgaXMgbm8gcGFnZSB5ZXQuXG4gICAgY29uc3Qga2VlcHMgPSB0aGlzLnBhZ2UgPT09ICdpbnB1dHMnIHx8IHRoaXMucGFnZSA9PT0gJ2RpYWxvZ3MnO1xuICAgIGlmICgha2VlcHMgfHwgIXRoaXMudGFicz8uZWwubmV4dEVsZW1lbnRTaWJsaW5nKSB0aGlzLmRyYXdQYWdlKCk7XG4gIH1cblxuICBwcml2YXRlIGhvbGQoZHJhZ2dpbmc6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmRyYWdnaW5nID0gZHJhZ2dpbmc7XG4gICAgaWYgKGRyYWdnaW5nIHx8ICF0aGlzLnN0YWxlKSByZXR1cm47XG4gICAgdGhpcy5zdGFsZSA9IGZhbHNlO1xuICAgIHRoaXMucmVmcmVzaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SGVhZGVyKCk6IHZvaWQge1xuICAgIHRoaXMuaGVhZGVyPy5yZW1vdmUoKTtcbiAgICB0aGlzLmhlYWRlciA9IHVpLnBhbmVIZWFkZXIodGhpcy5jb250ZW50RWwsIFtcbiAgICAgIHsgaWNvbjogJ3BsdXMnLCBsYWJlbDogJ0FkZCBpdGVtJywgaWQ6ICdhZGQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMucGx1Z2luLmFkZEl0ZW0oKSB9LFxuICAgICAgLy8gT25lIGxpbmUgb3IgdHdvIHBlciByb3cuIFRoZSBoZWFkZXIgaXMgcmVidWlsdCBvbiBhIGNoYW5nZSwgc28gdGhlIGljb24gZm9sbG93cy5cbiAgICAgIHVpLmRlbnNpdHlBY3Rpb24odGhpcy5wbHVnaW4uZGF0YS5kZW5zaXR5LCAoZGVuc2l0eSkgPT4ge1xuICAgICAgICB0aGlzLnBsdWdpbi5kYXRhLmRlbnNpdHkgPSBkZW5zaXR5O1xuICAgICAgICB2b2lkIHRoaXMucGx1Z2luLnNhdmUoKTtcbiAgICAgIH0pLFxuICAgIF0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IHRoaXMuY29udGVudEVsO1xuICAgIHRoaXMubGVhdmVQYWdlKCk7XG4gICAgdGhpcy5sZWF2ZVBhZ2UgPSAoKSA9PiB7fTtcbiAgICB3aGlsZSAodGhpcy50YWJzPy5lbC5uZXh0U2libGluZykgdGhpcy50YWJzLmVsLm5leHRTaWJsaW5nLnJlbW92ZSgpO1xuICAgIGNvbnN0IGNvbXBhY3QgPSB0aGlzLndhdGNoPy5wYW5lLmNvbXBhY3QgPz8gdWkucGFuZUNvbnRleHQoZWwpLmNvbXBhY3Q7XG4gICAgLy8gQSBib2FyZCBmaWxscyBpdHMgcGFuZTogdGhlIGNsYXNzIGdvZXMgb24gdGhlIGJvYXJkJ3MgY29udGFpbmVyLCBhbmQgdGhlIGJvYXJkIGlzIGRyYXduIHN0cmFpZ2h0IGludG8gaXQuXG4gICAgZWwudG9nZ2xlQ2xhc3MoJ2hlbC1ib2FyZC1wYWdlJywgdGhpcy5wYWdlID09PSAnYm9hcmQnICYmICFjb21wYWN0KTtcbiAgICBpZiAodGhpcy5wYWdlID09PSAnYm9hcmQnICYmICFjb21wYWN0KSByZXR1cm4gZHJhd0JvYXJkKGVsLCB0aGlzLnBsdWdpbiwgKGRyYWdnaW5nKSA9PiB0aGlzLmhvbGQoZHJhZ2dpbmcpKTtcbiAgICBjb25zdCBwYWdlID0gZWwuY3JlYXRlRGl2KCk7XG4gICAgLy8gVGhlIHBhZ2UncyBwYWRkaW5nIGFuZCB0aGUgc3BhY2UgYmV0d2VlbiBpdHMgY2FyZHMgYW5kIHN0YXRlcy5cbiAgICBwYWdlLmFkZENsYXNzKCdoZWwtcGFnZScpO1xuICAgIGlmICh0aGlzLnBhZ2UgPT09ICdib2FyZCcpIGRyYXdCb2FyZExpc3QocGFnZSwgdGhpcy5wbHVnaW4pO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2l0ZW1zJykgZHJhd0l0ZW1zKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLmZpbHRlcik7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnaW5wdXRzJykgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3SW5wdXRzKHBhZ2UsIHRoaXMuYXBwKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdzdGF0dXMnKSBkcmF3U3RhdHVzKHBhZ2UpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2NhcmRzJykgdGhpcy5sZWF2ZVBhZ2UgPSBkcmF3Q2FyZHMocGFnZSk7XG4gICAgZWxzZSB0aGlzLmxlYXZlUGFnZSA9IGRyYXdEaWFsb2dzKHBhZ2UsIHRoaXMucGx1Z2luLCB0aGlzLmNvbnRhaW5lckVsKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBpdGVtcyBhcyBhIGJvYXJkOiBkcmFnIGEgY2FyZCBiZXR3ZWVuIGxhbmVzLCBvciB1c2UgaXRzIG1lbnUgKGRyYWdnaW5nIGhhcyBubyBrZXlib2FyZCBlcXVpdmFsZW50KS5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgU1RBVFVTRVMgfSBmcm9tICcuLi9kYXRhJztcbmltcG9ydCB7IGl0ZW1NZW51LCBvcGVuSXRlbSB9IGZyb20gJy4uL2l0ZW0tcGFydHMnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG4vKiogVGhlIGJvYXJkIHdoZXJlIGl0IGRvZXMgbm90IGZpdCAoYSBzaWRlIHBhbmVsLCBhIG5hcnJvdyBwYW5lKTogb25lIGxpbmUgcGVyIGl0ZW0sIGdyb3VwZWQgYnkgbGFuZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Qm9hcmRMaXN0KGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4pOiB2b2lkIHtcbiAgdWkuYnV0dG9uKHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdCb2FyZCcgfSksIHsgdGV4dDogJ0FkZCBpdGVtJywgaWNvbjogJ3BsdXMnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgcGx1Z2luLmFkZEl0ZW0oKSB9KTtcbiAgZm9yIChjb25zdCBzdGF0dXMgb2YgU1RBVFVTRVMpIHtcbiAgICBjb25zdCBpdGVtcyA9IHBsdWdpbi5kYXRhLml0ZW1zLmZpbHRlcigoaSkgPT4gaS5zdGF0dXMgPT09IHN0YXR1cy5pZCk7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IHN0YXR1cy50ZXh0LCBjb3VudDogaXRlbXMubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlOiBpdGVtLm5hbWUsIG1ldGE6IGl0ZW0ua2luZCwgb25DbGljazogKCkgPT4gdm9pZCBvcGVuSXRlbShwbHVnaW4sIGl0ZW0pLCBtZW51OiAoKSA9PiBpdGVtTWVudShwbHVnaW4sIGl0ZW0pIH0pO1xuICAgIH1cbiAgfVxufVxuXG4vKiogYGhvbGRgIHN0b3BzIHJlZHJhd3Mgd2hpbGUgYSBjYXJkIGlzIGRyYWdnZWQ6IGEgcmVkcmF3IHdvdWxkIHRha2UgdGhlIGNhcmQgYXdheS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Qm9hcmQoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaG9sZDogKGRyYWdnaW5nOiBib29sZWFuKSA9PiB2b2lkKTogdm9pZCB7XG4gIGNvbnN0IGJvYXJkID0gdWkuYm9hcmQoZWwsIHtcbiAgICBsYWJlbDogJ0l0ZW1zJyxcbiAgICBvbkRyYWdTdGFydDogKCkgPT4gaG9sZCh0cnVlKSxcbiAgICBvbkRyYWdFbmQ6ICgpID0+IGhvbGQoZmFsc2UpLFxuICAgIG9uRHJvcDogKGlkLCBsYW5lLCBpbmRleCkgPT4ge1xuICAgICAgY29uc3Qgc3RhdHVzID0gU1RBVFVTRVMuZmluZCgocykgPT4gcy5pZCA9PT0gbGFuZSk7XG4gICAgICBpZiAoc3RhdHVzKSB2b2lkIHBsdWdpbi5tb3ZlKGlkLCBzdGF0dXMuaWQsIGluZGV4KTtcbiAgICB9LFxuICB9KTtcbiAgZm9yIChjb25zdCBzdGF0dXMgb2YgU1RBVFVTRVMpIHtcbiAgICBjb25zdCBpdGVtcyA9IHBsdWdpbi5kYXRhLml0ZW1zLmZpbHRlcigoaSkgPT4gaS5zdGF0dXMgPT09IHN0YXR1cy5pZCk7XG4gICAgY29uc3QgbGFuZSA9IGJvYXJkLmxhbmUoeyBpZDogc3RhdHVzLmlkLCBsYWJlbDogc3RhdHVzLnRleHQsIHRpdGxlOiBzdGF0dXMudGV4dCwgb25UaXRsZUNsaWNrOiAoKSA9PiB1aS5ub3RpY2UoYCR7aXRlbXMubGVuZ3RofSBpbiAke3N0YXR1cy50ZXh0fWApIH0pO1xuICAgIHVpLmJhZGdlKGxhbmUuaGVhZCwgU3RyaW5nKGl0ZW1zLmxlbmd0aCksIHN0YXR1cy50b25lKTtcbiAgICBpZiAoIWl0ZW1zLmxlbmd0aCkgdWkuZW1wdHlTdGF0ZShsYW5lLmxpc3QsICdObyBpdGVtcycsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIGl0ZW1zKSB7XG4gICAgICBjb25zdCBjYXJkID0gbGFuZS5jYXJkKHtcbiAgICAgICAgaWQ6IGl0ZW0uaWQsXG4gICAgICAgIGxhYmVsOiBpdGVtLm5hbWUsXG4gICAgICAgIG9uT3BlbjogKCkgPT4gdm9pZCBvcGVuSXRlbShwbHVnaW4sIGl0ZW0pLFxuICAgICAgICBjaGVjazogeyBjaGVja2VkOiBzdGF0dXMuaWQgPT09ICdkb25lJywgbGFiZWw6IGBEb25lOiAke2l0ZW0ubmFtZX1gLCBvblRvZ2dsZTogKGRvbmUpID0+IHZvaWQgcGx1Z2luLm1vdmUoaXRlbS5pZCwgZG9uZSA/ICdkb25lJyA6ICd0b2RvJywgMCkgfSxcbiAgICAgIH0pO1xuICAgICAgY2FyZC5jb250ZW50LnNldFRleHQoaXRlbS5uYW1lKTtcbiAgICAgIHVpLm1vcmVCdXR0b24oY2FyZC5hY3Rpb25zLCAoKSA9PiBpdGVtTWVudShwbHVnaW4sIGl0ZW0pKTtcbiAgICAgIHVpLmJhZGdlKGNhcmQubWV0YSwgaXRlbS5raW5kKTtcbiAgICAgIGlmIChpdGVtLnBpbm5lZCkgdWkuY2hpcChjYXJkLm1ldGEsICdQaW5uZWQnLCB7IHRvbmU6ICdhY2NlbnQnIH0pO1xuICAgIH1cbiAgICBpZiAoc3RhdHVzLmlkID09PSAndG9kbycpIHVpLmJ1dHRvbihsYW5lLmZvb3RlciwgeyB0ZXh0OiAnQWRkIGl0ZW0nLCBpY29uOiAncGx1cycsIHZhcmlhbnQ6ICdsaW5rJywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4uYWRkSXRlbSgpIH0pO1xuICB9XG59XG4iLCAiLy8gUGFydHMgdGhhdCBncm91cCBjb250ZW50OiBjYXJkcywgZGlzY2xvc3VyZSBjYXJkcywga2V5LXZhbHVlIGxpc3RzLCBjb2RlIGJsb2NrcywgY2hhbmdlZCBsaW5lcywgY29tbWVudCB0aHJlYWRzLCBhbmQgdGhlIHBhcnRzIGZvclxuLy8gY29sbGVjdGlvbnMgd2l0aCBhcnR3b3JrIGFuZCBmaWd1cmVzIChtZWRpYSBjYXJkcywgcmF0aW5ncywgc3RhdCB0aWxlcywgaGVhZGluZ3MsIGEgbW9udGggZ3JpZCksIGFuZCB0aGUgcGFydHMgdGhhdFxuLy8gY2hhbmdlIHRoZSBsYXlvdXQgYXMgdGhlIHBhbmVsIGlzIHJlc2l6ZWQuXG5pbXBvcnQgeyB1aSwgdHlwZSBEcmF3ZXJIYW5kbGUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbi8qKiBSZXR1cm5zIHdoYXQgZnJlZXMgdGhlIHBhZ2U6IHRoZSBsYXlvdXRzIHdhdGNoaW5nIGl0cyB3aWR0aC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Q2FyZHMoZWw6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDYXJkJyksIHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcbiAgdWkuc3RhdHVzVGV4dChjYXJkLmJvZHksICdTeW5jZWQgYSBtaW51dGUgYWdvJywgJ3N1Y2Nlc3MnKTtcbiAgdWkuYnV0dG9uKGNhcmQuZm9vdGVyLCB7IHRleHQ6ICdPcGVuJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ09wZW5lZCBSZWFkaW5nIGxpc3QnKSB9KTtcblxuICBjb25zdCB3YXJuaW5nID0gdWkuY2FyZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FyZCB0aGF0IG5lZWRzIGF0dGVudGlvbicpLCB7IHRpdGxlOiAnV2hpY2ggZm9sZGVyPycsIGljb246ICdjaXJjbGUtaGVscCcsIHRvbmU6ICd3YXJuaW5nJywgYXR0ZW50aW9uOiB0cnVlIH0pO1xuICB1aS5jaG9pY2VMaXN0KHdhcm5pbmcuYm9keSwge1xuICAgIGxhYmVsOiAnRm9sZGVyJyxcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdGVzJywgdGV4dDogJ05vdGVzJywga2V5OiAnMScgfSwgeyB2YWx1ZTogJ2FyY2hpdmUnLCB0ZXh0OiAnQXJjaGl2ZScsIGtleTogJzInIH1dLFxuICAgIG9uQ2hhbmdlOiAodikgPT4gdm9pZCB1aS5ub3RpY2UoYFBpY2tlZCAke3Z9YCksXG4gIH0pO1xuXG4gIC8vIFdpdGhvdXQgYG9uVG9nZ2xlYCBhIGRpc2Nsb3N1cmUgY2FyZCBvcGVucyBhbmQgY2xvc2VzIGl0c2VsZi5cbiAgY29uc3QgbW9yZSA9IHVpLmRpc2Nsb3N1cmUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0Rpc2Nsb3N1cmUnKSwgeyB0aXRsZTogJ0Fib3V0IHRoaXMgbGlzdCcsIHN1bW1hcnk6ICdOb3RlcyBhbmQgbGlua3MnLCBvcGVuOiB0cnVlIH0pO1xuICB1aS5iYWRnZShtb3JlLmxlYWQsICcxJywgJ2FjY2VudCcpO1xuICB1aS5rZXlWYWx1ZShtb3JlLmJvZHksIFtcbiAgICB7IGtleTogJ0ZvbGRlcicsIHZhbHVlOiAnTm90ZXMvTGlzdHMnIH0sXG4gICAgeyBrZXk6ICdLaW5kcycsIHZhbHVlOiBbJ25vdGUnLCAnbGluayddLCBpc05ldzogKGspID0+IGsgPT09ICdsaW5rJyB9LFxuICAgIHsga2V5OiAnU2VjcmV0cycsIHZhbHVlOiBbXSwgZW1wdHk6ICdOb25lJyB9LFxuICBdKTtcblxuICAvLyBBIHRhYmxlIG9mIGNvbnRlbnRzOiBhIHBhbmVsIHRoYXQgZm9sZHMgZnJvbSBpdHMgaGVhZCBiZXNpZGUgYSB3aWRlIHBhZ2UsIHRpY2tzIGJlc2lkZSBhIG5hcnJvdyBvbmUuXG4gIGNvbnN0IGNvbnRlbnRzID0gdWkudG9jKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdUYWJsZSBvZiBjb250ZW50cycpLCB7XG4gICAgaXRlbXM6IFt7IGlkOiAnY2FyZCcsIHRleHQ6ICdDYXJkJyB9LCB7IGlkOiAnZGlzY2xvc3VyZScsIHRleHQ6ICdEaXNjbG9zdXJlJywgbGV2ZWw6IDIgfSwgeyBpZDogJ2NvZGUnLCB0ZXh0OiAnQ29kZSBibG9jaycgfV0sXG4gICAgYWN0aXZlOiAnY2FyZCcsXG4gICAgb25TZWxlY3Q6IChpZCkgPT4gY29udGVudHMuc2V0QWN0aXZlKGlkKSxcbiAgfSk7XG5cbiAgdWkuY29kZUJsb2NrKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2RlIGJsb2NrJyksIFwiY29uc3QgY2FyZCA9IHVpLmNhcmQoZWwsIHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcXG51aS5zdGF0dXNUZXh0KGNhcmQuYm9keSwgJ1N5bmNlZCBhIG1pbnV0ZSBhZ28nLCAnc3VjY2VzcycpO1wiLCB7IGxhYmVsOiAnQ2FyZCBjb2RlJyB9KTtcblxuICB1aS5kaWZmKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDaGFuZ2VkIGxpbmVzJyksIFtcbiAgICB7IGtpbmQ6ICdnYXAnLCBjb3VudDogNCB9LFxuICAgIHsga2luZDogJ3NhbWUnLCB0ZXh0OiAnIyMgUmVhZGluZyBsaXN0JyB9LFxuICAgIHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0OiAnVHdvIG5vdGVzIHRvIHJlYWQuJyB9LFxuICAgIHsga2luZDogJ2FkZGVkJywgdGV4dDogJ1RocmVlIG5vdGVzIHRvIHJlYWQuJyB9LFxuICBdLCB7IGxhYmVsOiAnQ2hhbmdlcyB0byB0aGUgcmVhZGluZyBsaXN0JyB9KTtcblxuICBjb25zdCBoZWFkaW5nID0gdWkuc2VjdGlvbkhlYWRpbmcoZWwsIHsgdGl0bGU6ICdDb2xsZWN0aW9uJywgZXh0cmE6ICczIGl0ZW1zJywgbGV2ZWw6IDMgfSk7XG4gIHVpLmJ1dHRvbihoZWFkaW5nLmFjdGlvbnMsIHsgdGV4dDogJ1JlZnJlc2gnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnVXAgdG8gZGF0ZScpIH0pO1xuICB1aS5zdGF0VGlsZXMoZWwsIFt7IHZhbHVlOiAnMycsIGxhYmVsOiAnSXRlbXMnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMyBpdGVtcycpIH0sIHsgdmFsdWU6ICcxJywgbGFiZWw6ICdVbnJlYWQnIH1dKTtcbiAgY29uc3QgZ3JpZCA9IHVpLm1lZGlhR3JpZChlbCwgeyBtaW5XaWR0aDogMTIwIH0pO1xuICBmb3IgKGNvbnN0IHRpdGxlIG9mIFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJ10pIHtcbiAgICBjb25zdCBpdGVtID0gdWkubWVkaWFDYXJkKGdyaWQsIHsgYXJ0OiB7IHRpdGxlIH0sIHRpdGxlIH0pO1xuICAgIHVpLnJhdGluZyhpdGVtLmJvZHksIHsgdmFsdWU6IDQgfSk7XG4gICAgdWkuZmlndXJlcyhpdGVtLmJvZHksIFt7IHRleHQ6ICcxMicsIGxhYmVsOiAnTm90ZXMnLCBpY29uOiAnZmlsZS10ZXh0JyB9XSk7XG4gICAgdWkuYnV0dG9uKGl0ZW0uZm9vdGVyLCB7IHRleHQ6ICdPcGVuJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoYE9wZW5lZCAke3RpdGxlfWApIH0pO1xuICB9XG4gIHVpLmFydHdvcmsodWkubWVkaWFHcmlkKGVsLCB7IGxheW91dDogJ3N0cmlwJywgbWluV2lkdGg6IDgwIH0pLCB7IHRpdGxlOiAnTm8gY292ZXInLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnTm8gY292ZXIgeWV0JykgfSk7XG4gIHVpLm1vbnRoR3JpZCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTW9udGgnKSwgeyBtb250aDogbmV3IERhdGUoKSwgZXZlbnRzOiAoZGF5KSA9PiAoZGF5LmVuZHNXaXRoKCctMTUnKSA/IFt7IHRpdGxlOiAnUmV2aWV3JywgbGVhZDogJzk6MDAnIH1dIDogW10pIH0pO1xuXG4gIGNvbnN0IHRhbGsgPSB1aS50aHJlYWQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1RocmVhZCcpKTtcbiAgdGFsay5ldmVudCgnTm92IDI2LCA5OjAwIEFNIFx1MDBCNyBJdGVtIGFkZGVkJyk7XG4gIGNvbnN0IGFza2VkID0gdGFsay5lbnRyeSgpO1xuICB1aS50aHJlYWRUZXh0KHVpLmNhcmQoYXNrZWQuZWwsIHsgY29tcGFjdDogdHJ1ZSwgdGl0bGU6ICdBZGEnLCBpY29uOiAndXNlcicgfSkuYm9keSwgJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycpO1xuICBjb25zdCBhbnN3ZXIgPSBhc2tlZC5yZXBsaWVzKCkuZW50cnkoKTtcbiAgdWkudGhyZWFkVGV4dCh1aS5jYXJkKGFuc3dlci5lbCwgeyBjb21wYWN0OiB0cnVlLCB0aXRsZTogJ1lvdScsIGljb246ICd1c2VyJywgdG9uZTogJ2FjY2VudCcgfSkuYm9keSwgJ05vdCB5ZXQuXFxuQWZ0ZXIgdGhlIHJldmlldy4nKTtcblxuICBjb25zdCBjaGF0ID0gdWkuY2hhdCh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2hhdCcpKTtcbiAgY2hhdC5zeXN0ZW0oJ05vdiAyNiwgOTowMCBBTSBcdTAwQjcgSXRlbSBhZGRlZCcpO1xuICBjb25zdCBxdWVzdGlvbiA9IGNoYXQubWVzc2FnZSh7IGF1dGhvcjogJ0FkYScsIGljb246ICd1c2VyJywgbWV0YTogJzk6MDIgQU0nIH0pO1xuICB1aS50aHJlYWRUZXh0KHF1ZXN0aW9uLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkudGhyZWFkVGV4dChjaGF0Lm1lc3NhZ2UoeyBzaWRlOiAnZW5kJywgbWV0YTogJzk6MDUgQU0nIH0pLmJvZHksICdOb3QgeWV0LicpO1xuXG4gIC8vIEFuIGFkZHJlc3MgYmFyOiBhIGxvY2F0aW9uIGF0IHJlc3QsIGEgYm94IHdpdGggZ3JvdXBlZCByZXN1bHRzIG9uY2UgY2xpY2tlZC5cbiAgY29uc3Qgc2hlbGZOYW1lcyA9IFsnUmVhZGluZyBsaXN0JywgJ0lkZWFzJ107XG4gIGNvbnN0IGJhciA9IHVpLm9tbmlib3godWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0FkZHJlc3MgYmFyJyksIHtcbiAgICBpY29uOiAnZmlsZS10ZXh0JyxcbiAgICBvblF1ZXJ5OiAocSkgPT4gYmFyLnNldFJlc3VsdHMoW3sgdGl0bGU6ICdTaGVsdmVzJywgcm93czogc2hlbGZOYW1lcy5maWx0ZXIoKG4pID0+IG4udG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhxLnRvTG93ZXJDYXNlKCkpKS5tYXAoKHRpdGxlKSA9PiAoeyB0aXRsZSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSkpIH1dKSxcbiAgICBvbkNob29zZTogKHJvdykgPT4gdm9pZCB1aS5ub3RpY2UoYE9wZW5lZCAke3Jvdy50aXRsZX1gKSxcbiAgfSk7XG4gIGJhci5sb2NhdGlvbkVsLnNldFRleHQoJ1JlYWRpbmcgbGlzdCcpO1xuXG4gIC8vIFJvd3MgaW4gYSBuYXJyb3cgcGFuZSwgYSB0YWJsZSB3aGVyZSB0aGVyZSBpcyByb29tOiBkcmF3biBhZ2FpbiBhcyB0aGUgcGFuZWwgaXMgcmVzaXplZCBhY3Jvc3MgYSB3aWR0aC5cbiAgY29uc3Qgc2hlbHZlcyA9IFt7IG5hbWU6ICdSZWFkaW5nIGxpc3QnLCBub3RlczogJzEyJyB9LCB7IG5hbWU6ICdJZGVhcycsIG5vdGVzOiAnNCcgfV07XG4gIGNvbnN0IGxheW91dCA9IHVpLnJlc3BvbnNpdmUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1Jlc3BvbnNpdmUgbGF5b3V0JyksIHtcbiAgICByZW5kZXI6IChhcmVhLCBmb3JtYXQpID0+IHtcbiAgICAgIGlmIChmb3JtYXQgPT09ICduYXJyb3cnKSBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkubGlzdFJvdyhhcmVhLCB7IHRpdGxlOiBzLm5hbWUsIG1ldGE6IHMubm90ZXMgfSk7XG4gICAgICBlbHNlIHVpLnRhYmxlKGFyZWEsIHsgY29sdW1uczogW3sga2V5OiAnbmFtZScsIHRpdGxlOiAnU2hlbGYnLCBjZWxsOiAocykgPT4gcy5uYW1lIH0sIHsga2V5OiAnbm90ZXMnLCB0aXRsZTogJ05vdGVzJywgY2VsbDogKHMpID0+IHMubm90ZXMgfV0sIHJvd3M6IHNoZWx2ZXMgfSk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIENhcmRzIHNpZGUgYnkgc2lkZSB0aGF0IHJlLXdyYXAgYnkgdGhlbXNlbHZlcy5cbiAgY29uc3Qgd3JhcHBpbmcgPSB1aS5jb2x1bW5HcmlkKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdDb2x1bW4gZ3JpZCcpLCB7IG1pbjogMjAwIH0pO1xuICBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkuY2FyZCh3cmFwcGluZywgeyB0aXRsZTogcy5uYW1lLCBjb21wYWN0OiB0cnVlIH0pO1xuICAvLyBBIGxpc3QgYW5kIHRoZSBzaGVsZiBpdCBvcGVuczogc2lkZSBieSBzaWRlLCBvciBvbmUgYXQgYSB0aW1lIHdpdGggQmFjayB3aGVuIHRoZSBwYW5lIGlzIG5hcnJvdy5cbiAgY29uc3QgbWQgPSB1aS5tYXN0ZXJEZXRhaWwodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xpc3QgYW5kIGl0ZW0nKSwgeyBvbkJhY2s6ICgpID0+IG1kLnNldE9wZW4oZmFsc2UpIH0pO1xuICBmb3IgKGNvbnN0IHMgb2Ygc2hlbHZlcykgdWkubGlzdFJvdyhtZC5tYXN0ZXIsIHsgdGl0bGU6IHMubmFtZSwgb25DbGljazogKCkgPT4geyBtZC5kZXRhaWwuc2V0VGV4dChzLm5hbWUpOyBtZC5zZXRPcGVuKHRydWUpOyB9IH0pO1xuICAvLyBPbmUgdGhpbmcgZnJvbSB0aGUgcGFnZSwgYXQgaXRzIHJpZ2h0IGVkZ2UuIEEgcGx1Z2luIHBhc3NlcyBpdHMgdmlldyBhcyBgcGFnZWAsIGFuZCBjbG9zZXMgaXQgd2hlbiB0aGUgcGFnZSBnb2VzLlxuICBsZXQgZHJhd2VyOiBEcmF3ZXJIYW5kbGUgfCBudWxsID0gbnVsbDtcbiAgY29uc3QgY2xvc2VEcmF3ZXIgPSAoKSA9PiB7XG4gICAgZHJhd2VyPy5kZXN0cm95KCk7XG4gICAgZHJhd2VyID0gbnVsbDtcbiAgfTtcbiAgY29uc3Qgb3BlbmVyID0gdWkuYnV0dG9uKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEcmF3ZXInKSwge1xuICAgIHRleHQ6ICdBYm91dCB0aGUgcmVhZGluZyBsaXN0JyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBjb25zdCBjbG9zZSA9ICgpID0+IHtcbiAgICAgICAgY2xvc2VEcmF3ZXIoKTtcbiAgICAgICAgb3BlbmVyLmVsLmZvY3VzKCk7XG4gICAgICB9O1xuICAgICAgZHJhd2VyID0gdWkuZHJhd2VyKHsgbGFiZWw6ICdSZWFkaW5nIGxpc3QnLCBwYWdlOiBlbC5wYXJlbnRFbGVtZW50ISwgb25DbG9zZTogY2xvc2UgfSk7XG4gICAgICBkcmF3ZXIuaGVhZC5jcmVhdGVEaXYoeyB0ZXh0OiAnUmVhZGluZyBsaXN0JyB9KTtcbiAgICAgIHVpLmJ1dHRvbihkcmF3ZXIuaGVhZCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd4JywgbGFiZWw6ICdDbG9zZScsIG9uQ2xpY2s6IGNsb3NlIH0pO1xuICAgICAgdWkua2V5VmFsdWUoZHJhd2VyLmJvZHksIFt7IGtleTogJ0ZvbGRlcicsIHZhbHVlOiAnTm90ZXMvTGlzdHMnIH1dKTtcbiAgICB9LFxuICB9KTtcbiAgLy8gVGhlIHNhbWUgd2F0Y2ggb24gYW4gZWxlbWVudCBvZiB5b3VyIG93biwgdG8gY2hhbmdlIHNvbWV0aGluZyB3aXRob3V0IHJlZHJhd2luZyBpdC5cbiAgY29uc3Qgc3RhdHVzID0gdWkuc3RhdHVzVGV4dChlbCwgYEZvcm1hdDogJHtsYXlvdXQuZm9ybWF0fWApO1xuICBjb25zdCB3YXRjaCA9IHVpLndhdGNoRm9ybWF0KGxheW91dC5lbCwgKGZvcm1hdCkgPT4gc3RhdHVzLnNldFRleHQoYEZvcm1hdDogJHtmb3JtYXR9YCkpO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGxheW91dC5zdG9wKCk7XG4gICAgbWQuc3RvcCgpO1xuICAgIGNsb3NlRHJhd2VyKCk7XG4gICAgd2F0Y2guc3RvcCgpO1xuICB9O1xufVxuIiwgIi8vIEV2ZXJ5dGhpbmcgdGhhdCBvcGVucyBvdmVyIHRoZSBwYWdlOiBtb2RhbHMsIHBvcG92ZXJzLCBtZW51cyBhbmQgbm90aWNlcywgYW5kIHRoZSBzdGFuZGFyZCBhY3Rpb25zLlxuaW1wb3J0IHsgdWksIHR5cGUgQWN0aW9uSWQsIHR5cGUgTWVudUl0ZW1TcGVjIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgZHJhd0Zsb2F0aW5nIH0gZnJvbSAnLi9mbG9hdGluZyc7XG5cbi8qKiBgaG9zdGAgaXMgd2hhdCB0aGUgZmxvYXRpbmcgYnV0dG9uIHNpdHMgb3Zlci4gUmV0dXJucyB3aGF0IHJlbW92ZXMgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0RpYWxvZ3MoZWw6IEhUTUxFbGVtZW50LCBwbHVnaW46IFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiwgaG9zdDogSFRNTEVsZW1lbnQpOiAoKSA9PiB2b2lkIHtcbiAgY29uc3QgeyBhcHAgfSA9IHBsdWdpbjtcblxuICBjb25zdCBtb2RhbHMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNb2RhbHMnKSwgeyBsYWJlbDogJ01vZGFscycgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnQ29uZmlybScsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCB1aS5jb25maXJtKGFwcCwgeyB0aXRsZTogJ0Rpc2NhcmQgY2hhbmdlcycsIG1lc3NhZ2U6ICdEaXNjYXJkIHRoZSBjaGFuZ2VzIHRvIHRoaXMgaXRlbT8nLCBhY3Rpb246ICdEaXNjYXJkJywgZGFuZ2VyOiB0cnVlIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywgeyB0ZXh0OiAnUHJvbXB0Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5wcm9tcHQoYXBwLCB7IHRpdGxlOiAnUmVuYW1lIGl0ZW0nLCBsYWJlbDogJ05hbWUnLCB2YWx1ZTogJ1JlYWRpbmcgbGlzdCcsIGFjdGlvbjogJ1JlbmFtZScgfSkgfSk7XG4gIHVpLmJ1dHRvbihtb2RhbHMsIHtcbiAgICB0ZXh0OiAnQ2hvb3NlJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmNob29zZShhcHAsIHtcbiAgICAgIHRpdGxlOiAnUGljayBhIHRlbXBsYXRlJyxcbiAgICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnYmxhbmsnLCB0ZXh0OiAnQmxhbmsnLCBkZXRhaWw6ICdBbiBlbXB0eSBub3RlJywgaWNvbjogJ2ZpbGUnIH0sIHsgdmFsdWU6ICdkYWlseScsIHRleHQ6ICdEYWlseSBub3RlJywgZGV0YWlsOiAnSGVhZGluZ3MgZm9yIHRoZSBkYXknLCBpY29uOiAnY2FsZW5kYXInIH1dLFxuICAgIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdGb3JtJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLmZvcm0oYXBwLCB7XG4gICAgICB0aXRsZTogJ0ltcG9ydCBpdGVtcycsIGFjdGlvbjogJ0ltcG9ydCcsIG1lc3NhZ2U6ICdDb3BpZXMgdGhlIGl0ZW1zIGZyb20gYSBmb2xkZXIgaW50byB0aGlzIGxpc3QuJyxcbiAgICAgIGZpZWxkczogW1xuICAgICAgICB7IGlkOiAncGF0aCcsIGtpbmQ6ICd0ZXh0JywgbGFiZWw6ICdGb2xkZXInLCBwbGFjZWhvbGRlcjogJ05vdGVzL0xpc3RzJyB9LFxuICAgICAgICB7IGlkOiAna2luZCcsIGtpbmQ6ICdzZWxlY3QnLCBsYWJlbDogJ0tpbmQnLCBvcHRpb25zOiBbeyB2YWx1ZTogJ25vdGUnLCBsYWJlbDogJ05vdGUnIH0sIHsgdmFsdWU6ICdsaW5rJywgbGFiZWw6ICdMaW5rJyB9XSB9LFxuICAgICAgICB7IGlkOiAnd2hlbicsIGtpbmQ6ICdjaG9pY2UnLCBsYWJlbDogJ1doZW4nLCB2YWx1ZTogJ25vdycsIG9wdGlvbnM6IFt7IHZhbHVlOiAnbm93JywgbGFiZWw6ICdOb3cnIH0sIHsgdmFsdWU6ICdsYXRlcicsIGxhYmVsOiAnVG9uaWdodCcgfV0gfSxcbiAgICAgICAgeyBpZDogJ3BhcnRzJywga2luZDogJ211bHRpJywgbGFiZWw6ICdJbmNsdWRlJywgdmFsdWU6IFsndGFncyddLCBvcHRpb25zOiBbeyB2YWx1ZTogJ3RhZ3MnLCBsYWJlbDogJ1RhZ3MnIH0sIHsgdmFsdWU6ICdsaW5rcycsIGxhYmVsOiAnTGlua3MnIH1dIH0sXG4gICAgICAgIHsgaWQ6ICdvcGVuJywga2luZDogJ2NoZWNrYm94JywgbGFiZWw6ICdPcGVuIHdoZW4gZG9uZScsIHZhbHVlOiB0cnVlIH0sXG4gICAgICBdLFxuICAgIH0pLFxuICB9KTtcbiAgdWkuYnV0dG9uKG1vZGFscywge1xuICAgIHRleHQ6ICdEaWFsb2cnLFxuICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkuZGlhbG9nKGFwcCwge1xuICAgICAgdGl0bGU6ICdFeHBvcnQgaXRlbXMnLCBpY29uOiAnZG93bmxvYWQnLFxuICAgICAgcmVuZGVyOiAoYm9keSkgPT4gdm9pZCB1aS5rZXlWYWx1ZShib2R5LCBbeyBrZXk6ICdJdGVtcycsIHZhbHVlOiBTdHJpbmcocGx1Z2luLmRhdGEuaXRlbXMubGVuZ3RoKSB9LCB7IGtleTogJ0Zvcm1hdCcsIHZhbHVlOiAnTWFya2Rvd24nIH1dKSxcbiAgICAgIGFjdGlvbnM6IFt7IHRleHQ6ICdFeHBvcnQnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IChjdHgpID0+IGN0eC5jbG9zZSgnZXhwb3J0ZWQnKSB9XSxcbiAgICB9KSxcbiAgfSk7XG5cbiAgY29uc3QgaXRlbXMgPSAoKTogTWVudUl0ZW1TcGVjW10gPT4gW1xuICAgIHsgdGl0bGU6ICdSZW5hbWUnLCBpY29uOiAncGVuY2lsJywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1JlbmFtZScpIH0sXG4gICAgeyB0aXRsZTogJ1Bpbm5lZCcsIGNoZWNrZWQ6IHRydWUsIG9uQ2xpY2s6ICgpID0+IHt9IH0sXG4gICAgJ3NlcGFyYXRvcicsXG4gICAgeyB0aXRsZTogJ0RlbGV0ZScsIGljb246ICd0cmFzaC0yJywgZGFuZ2VyOiB0cnVlLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnRGVsZXRlJykgfSxcbiAgXTtcbiAgY29uc3QgZmxvYXRpbmcgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdQb3BvdmVycyBhbmQgbWVudXMnKSwgeyBsYWJlbDogJ1BvcG92ZXJzIGFuZCBtZW51cycgfSk7XG4gIGNvbnN0IGFuY2hvciA9IHVpLmJ1dHRvbihmbG9hdGluZywge1xuICAgIHRleHQ6ICdQb3BvdmVyJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBjb25zdCBwb3AgPSB1aS5wb3BvdmVyKGFuY2hvci5lbCwgeyB0aXRsZTogJ1F1aWNrIG5vdGUnLCBpY29uOiAnbWVzc2FnZS1jaXJjbGUnLCBxdW90ZTogJ1RoZSB0ZXh0IGl0IGlzIGFib3V0LicgfSk7XG4gICAgICB1aS50ZXh0SW5wdXQocG9wLmJvZHksIHsgcGxhY2Vob2xkZXI6ICdBZGQgYSBub3RlJywgbGFiZWw6ICdOb3RlJyB9KTtcbiAgICAgIHVpLmJ1dHRvbihwb3AuZm9vdGVyLCB7IHRleHQ6ICdTYXZlJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiBwb3AuY2xvc2UoKSB9KTtcbiAgICB9LFxuICB9KTtcbiAgLy8gVW5kZXIgdGhlIGJ1dHRvbiwgbm90IGF0IHRoZSBwb2ludGVyOiBhIGJ1dHRvbiBwcmVzc2VkIGZyb20gdGhlIGtleWJvYXJkIGhhcyBubyBwb2ludGVyIHBvc2l0aW9uLlxuICBjb25zdCBvcGVuZXIgPSB1aS5idXR0b24oZmxvYXRpbmcsIHtcbiAgICB0ZXh0OiAnTWVudScsXG4gICAgb25DbGljazogKCkgPT4ge1xuICAgICAgY29uc3QgeyBsZWZ0LCBib3R0b20gfSA9IG9wZW5lci5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHVpLm1lbnUoaXRlbXMoKSwgeyB4OiBsZWZ0LCB5OiBib3R0b20gfSwgeyBkb2M6IG9wZW5lci5lbC5vd25lckRvY3VtZW50IH0pO1xuICAgIH0sXG4gIH0pO1xuICB1aS5tZW51QnV0dG9uKGZsb2F0aW5nLCB7IHRleHQ6ICdBZGQgdG9cdTIwMjYnLCBpdGVtcyB9KTtcbiAgdWkubW9yZUJ1dHRvbihmbG9hdGluZywgaXRlbXMpO1xuICB1aS5zcGxpdEJ1dHRvbihmbG9hdGluZywgeyB0ZXh0OiAnU2hhcmUnLCBsYWJlbDogJ01vcmUgd2F5cyB0byBzaGFyZScsIGl0ZW1zOiBpdGVtcygpLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnU2hhcmVkJykgfSk7XG5cbiAgY29uc3Qgbm90aWNlcyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ05vdGljZXMnKSwgeyBsYWJlbDogJ05vdGljZXMnIH0pO1xuICBmb3IgKGNvbnN0IGtpbmQgb2YgWydpbmZvJywgJ3N1Y2Nlc3MnLCAnZXJyb3InXSBhcyBjb25zdCkge1xuICAgIHVpLmJ1dHRvbihub3RpY2VzLCB7IHRleHQ6IGtpbmQsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdWkubm90aWNlKGBUaGlzIGlzIGEgJHtraW5kfSBub3RpY2UuYCwgeyBraW5kIH0pIH0pO1xuICB9XG4gIHVpLmJ1dHRvbihub3RpY2VzLCB7XG4gICAgdGV4dDogJ1dpdGggYW4gYWN0aW9uJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnMiBpdGVtcyBuZWVkIHJldmlldy4nLCB7IGFjdGlvbjogeyB0ZXh0OiAnUmV2aWV3Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1Jldmlld2luZy4nKSB9IH0pLFxuICB9KTtcblxuICBjb25zdCBsZWF2ZSA9IGRyYXdGbG9hdGluZyhlbCwgcGx1Z2luLCBob3N0KTtcblxuICAvLyBBIHN0YW5kYXJkIGFjdGlvbiBoYXMgaXRzIGljb24sIGxhYmVsIGFuZCBsb29rIGFscmVhZHkuIGBkZWxldGVgIGFuZCBgcmVtb3ZlYCBhc2sgZmlyc3QuXG4gIGNvbnN0IGFjdGlvbnMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdTdGFuZGFyZCBhY3Rpb25zJyksIHsgbGFiZWw6ICdTdGFuZGFyZCBhY3Rpb25zJyB9KTtcbiAgZm9yIChjb25zdCBpZCBvZiBPYmplY3Qua2V5cyh1aS5TVEFOREFSRF9BQ1RJT05TKSBhcyBBY3Rpb25JZFtdKSB7XG4gICAgdWkuYWN0aW9uKGFjdGlvbnMsIGlkLCB7IGFwcCwgc3ViamVjdDogJ0V4YW1wbGUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSh1aS5TVEFOREFSRF9BQ1RJT05TW2lkXS5sYWJlbCkgfSk7XG4gIH1cbiAgcmV0dXJuIGxlYXZlO1xufVxuIiwgIi8vIHVpLmZsb2F0aW5nQnV0dG9uOiBhIHRhYiBvbiB0aGUgYm90dG9tIGVkZ2Ugb2YgdGhlIHZpZXcsIHdpdGggYSBzbWFsbCBjb252ZXJzYXRpb24gaW4gaXRzIHBhbmVsLlxuaW1wb3J0IHsgdWksIHR5cGUgRmxvYXRpbmdQZWVrIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luIGZyb20gJy4uL21haW4nO1xuXG4vKiogUHV0cyB0aGUgdGFiIG92ZXIgYGhvc3RgIGFuZCBpdHMgY29udHJvbHMgaW4gYGVsYC4gUmV0dXJucyB3aGF0IHJlbW92ZXMgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd0Zsb2F0aW5nKGVsOiBIVE1MRWxlbWVudCwgcGx1Z2luOiBTYW1wbGVEZXNpZ25TeXN0ZW1QbHVnaW4sIGhvc3Q6IEhUTUxFbGVtZW50KTogKCkgPT4gdm9pZCB7XG4gIC8vIEEgcGFydCBuZXdlciB0aGFuIHRoZSBhcHAgaXQgcnVucyBpbiBpcyBub3QgdGhlcmU6IGxlYXZlIGl0cyBzZWN0aW9uIG91dCByYXRoZXIgdGhhbiBicmVhayB0aGUgcGFnZS5cbiAgaWYgKCF1aS5mbG9hdGluZ0J1dHRvbikgcmV0dXJuICgpID0+IHt9O1xuICBsZXQgcGVlazogRmxvYXRpbmdQZWVrIHwgbnVsbCA9IG51bGw7XG4gIGNvbnN0IGNsb3NlUGVlayA9ICgpID0+IHtcbiAgICBwZWVrPy5jbG9zZSgpO1xuICAgIHBlZWsgPSBudWxsO1xuICB9O1xuICBjb25zdCBvcmIgPSB1aS5mbG9hdGluZ0J1dHRvbihob3N0LCB7XG4gICAgc3RhdGU6IHsgcmVwbHk6IHRydWUgfSxcbiAgICBzaXplOiBwbHVnaW4uZGF0YS5wYW5lbFNpemUsXG4gICAgb25SZXNpemU6IChzaXplKSA9PiB7XG4gICAgICBwbHVnaW4uZGF0YS5wYW5lbFNpemUgPSBzaXplO1xuICAgICAgdm9pZCBwbHVnaW4uc2F2ZSgpO1xuICAgIH0sXG4gICAgLy8gT3BlbmluZyBpdCByZWFkcyB0aGUgcmVwbHkuXG4gICAgb25Ub2dnbGU6IChvcGVuKSA9PiB7XG4gICAgICBpZiAoIW9wZW4pIHJldHVybjtcbiAgICAgIGNsb3NlUGVlaygpO1xuICAgICAgb3JiLnNldFN0YXRlKHt9KTtcbiAgICB9LFxuICB9KTtcbiAgb3JiLnBhbmVsLnRpdGxlKHsgdGV4dDogJ1JlYWRpbmcgbGlzdCcsIHRvbmU6ICdhY2NlbnQnLCBzdGF0dXNMYWJlbDogJ09wZW4nIH0pO1xuICBjb25zdCB0YWxrID0gdWkuY2hhdChvcmIucGFuZWwuYm9keSk7XG4gIGNvbnN0IHNheSA9ICh0ZXh0OiBzdHJpbmcpID0+IHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgc2lkZTogJ2VuZCcgfSkuYm9keSwgdGV4dCk7XG4gIHVpLnRocmVhZFRleHQodGFsay5tZXNzYWdlKHsgYXV0aG9yOiAnQWRhJywgaWNvbjogJ3VzZXInIH0pLmJvZHksICdTaG91bGQgdGhpcyBnbyBpbiB0aGUgYXJjaGl2ZT8nKTtcbiAgdWkuYnV0dG9uKG9yYi5wYW5lbC5hY3Rpb25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2NoZWNrJywgbGFiZWw6ICdNYXJrIGFzIGRvbmUnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnRG9uZScpIH0pO1xuICB1aS5jb21wb3NlcihvcmIucGFuZWwuZm9vdCwgeyBsYXlvdXQ6ICdjYXJkJywgc3VibWl0SWNvbjogJ2Fycm93LXVwJywgcGxhY2Vob2xkZXI6ICdSZXBseVx1MjAyNicsIG9uU3VibWl0OiAodGV4dCkgPT4gdm9pZCBzYXkodGV4dCkgfSk7XG5cbiAgY29uc3QgY29udHJvbHMgPSB1aS50b29sYmFyKHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdGbG9hdGluZyBidXR0b24nKSwgeyBsYWJlbDogJ0Zsb2F0aW5nIGJ1dHRvbicgfSk7XG4gIHVpLmJ1dHRvbihjb250cm9scywge1xuICAgIHRleHQ6ICdQZWVrJyxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBvcmIuc2V0T3BlbihmYWxzZSk7XG4gICAgICBjb25zdCBzaG93biA9IG9yYi5wZWVrKHsgdGl0bGU6ICdSZWFkaW5nIGxpc3QnLCB0b25lOiAnYWNjZW50Jywgc3RhdHVzTGFiZWw6ICdPcGVuJywgdGV4dDogJ1Nob3VsZCB0aGlzIGdvIGluIHRoZSBhcmNoaXZlPycsIG9uQ2xpY2s6ICgpID0+IG9yYi5zZXRPcGVuKHRydWUpIH0pO1xuICAgICAgcGVlayA9IHNob3duO1xuICAgICAgdWkuYnV0dG9uKHNob3duLmhlYWQsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAneCcsIGxhYmVsOiAnRGlzbWlzcycsIG9uQ2xpY2s6IGNsb3NlUGVlayB9KTtcbiAgICAgIHVpLmJ1dHRvbihzaG93bi5waWNrcywge1xuICAgICAgICB0ZXh0OiAnTm90IHlldCcsXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgICBzYXkoJ05vdCB5ZXQuJyk7XG4gICAgICAgICAgb3JiLnNldE9wZW4odHJ1ZSk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9LFxuICB9KTtcbiAgcmV0dXJuICgpID0+IG9yYi5kZXN0cm95KCk7XG59XG4iLCAiLy8gQnV0dG9ucyBhbmQgZm9ybSBjb250cm9scy4gYHVpLnNldHRpbmdzLnNlY3Rpb25gIGlzIGEgaGVhZGluZyBhbmQgaXRzIGNvbnRhaW5lciwgaW4gYSB2aWV3IGFzIGluIGEgc2V0dGluZ3MgdGFiLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcblxuLyoqIFJldHVybnMgd2hhdCBmcmVlcyB0aGUgcGFnZSdzIGVkaXRvciwgZm9yIHdoZW4gdGhlIHBhZ2UgaXMgZHJhd24gb3Zlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SW5wdXRzKGVsOiBIVE1MRWxlbWVudCwgYXBwOiBBcHApOiAoKSA9PiB2b2lkIHtcbiAgY29uc3QgYnV0dG9ucyA9IHVpLnRvb2xiYXIodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0J1dHRvbnMnKSwgeyBsYWJlbDogJ0J1dHRvbiB2YXJpYW50cycgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEZWZhdWx0JyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ1ByaW1hcnknLCB2YXJpYW50OiAncHJpbWFyeScgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEYW5nZXInLCB2YXJpYW50OiAnZGFuZ2VyJyB9KTtcbiAgdWkuYnV0dG9uKGJ1dHRvbnMsIHsgdGV4dDogJ0xpbmsnLCB2YXJpYW50OiAnbGluaycgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3NldHRpbmdzJywgbGFiZWw6ICdDb25maWd1cmUnIH0pO1xuICB1aS5idXR0b24oYnV0dG9ucywgeyB0ZXh0OiAnUHJlc3NlZCcsIHByZXNzZWQ6IHRydWUgfSk7XG4gIHVpLmJ1dHRvbihidXR0b25zLCB7IHRleHQ6ICdEaXNhYmxlZCcsIGRpc2FibGVkOiB0cnVlIH0pO1xuXG4gIGNvbnN0IGZpZWxkcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdGaWVsZHMnKTtcbiAgLy8gQSBmaWVsZCBuYW1lcyBpdHMgY29udHJvbCBhbmQgc2hvd3MgaXRzIGhpbnQgYW5kIGVycm9yLlxuICBjb25zdCBuYW1lID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnTmFtZScsIGhpbnQ6ICdTaG93biBpbiB0aGUgbGlzdHMuJywgZmlsbDogdHJ1ZSB9KTtcbiAgdWkudGV4dElucHV0KG5hbWUuY29udHJvbCwgeyB2YWx1ZTogJ1JlYWRpbmcgbGlzdCcsIG9uSW5wdXQ6ICh2KSA9PiBuYW1lLnNldEVycm9yKHYudHJpbSgpID8gbnVsbCA6ICdFbnRlciBhIG5hbWUuJykgfSk7XG4gIGNvbnN0IGtleSA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0FQSSBrZXknLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQoa2V5LmNvbnRyb2wsIHsgc2VjcmV0OiB0cnVlLCBwbGFjZWhvbGRlcjogJ1Bhc3RlIHRoZSBrZXknIH0pO1xuICBjb25zdCBub3RlID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnRGVzY3JpcHRpb24nLCBmaWxsOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQobm90ZS5jb250cm9sLCB7IG11bHRpbGluZTogdHJ1ZSwgcm93czogMywgcGxhY2Vob2xkZXI6ICdXaGF0IHRoZSBpdGVtIGlzIGZvcicgfSk7XG4gIHVpLnRleHRJbnB1dCh1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdEdWUnLCBpbmxpbmU6IHRydWUgfSkuY29udHJvbCwgeyB0eXBlOiAnZGF0ZScsIHZhbHVlOiAnMjAyNi0wMy0wNScgfSk7XG4gIHVpLnRleHRJbnB1dCh1aS5maWVsZChmaWVsZHMsIHsgbGFiZWw6ICdCaWxsaW5nIG1vbnRoJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgdHlwZTogJ21vbnRoJywgdmFsdWU6ICcyMDI2LTAzJyB9KTtcbiAgY29uc3QgaW52YWxpZCA9IHVpLmZpZWxkKGZpZWxkcywgeyBsYWJlbDogJ0xpbWl0JywgaW5saW5lOiB0cnVlIH0pO1xuICB1aS50ZXh0SW5wdXQoaW52YWxpZC5jb250cm9sLCB7IHR5cGU6ICdudW1iZXInLCB2YWx1ZTogJzAnIH0pO1xuICBpbnZhbGlkLnNldEVycm9yKCdFbnRlciBhIG51bWJlciBhYm92ZSAwLicpO1xuICBjb25zdCBraW5kID0gdWkuZmllbGQoZmllbGRzLCB7IGxhYmVsOiAnS2luZCcsIGlubGluZTogdHJ1ZSB9KTtcbiAgdWkuZHJvcGRvd24oa2luZC5jb250cm9sLCB7IG9wdGlvbnM6IFt7IHZhbHVlOiAnbm90ZScsIHRleHQ6ICdOb3RlJyB9LCB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rJyB9XSwgdmFsdWU6ICdub3RlJyB9KTtcblxuICBjb25zdCBzd2l0Y2hlcyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdTd2l0Y2hlcyBhbmQgc2xpZGVycycpO1xuICBjb25zdCB0b2dnbGVzID0gdWkudG9vbGJhcihzd2l0Y2hlcywgeyBsYWJlbDogJ1N3aXRjaGVzJyB9KTtcbiAgdWkudG9nZ2xlKHRvZ2dsZXMsIHsgdmFsdWU6IHRydWUsIGxhYmVsOiAnU2hvdyBmaW5pc2hlZCBpdGVtcycgfSk7XG4gIHVpLnRvZ2dsZSh0b2dnbGVzLCB7IHZhbHVlOiBmYWxzZSwgbGFiZWw6ICdTeW5jIGl0ZW1zJywgZGlzYWJsZWQ6IHRydWUgfSk7XG4gIHVpLnNsaWRlcih1aS5maWVsZChzd2l0Y2hlcywgeyBsYWJlbDogJ0l0ZW1zIHBlciBwYWdlJywgaW5saW5lOiB0cnVlIH0pLmNvbnRyb2wsIHsgbWluOiAxMCwgbWF4OiA1MCwgc3RlcDogNSwgdmFsdWU6IDI1LCBsYWJlbDogJ0l0ZW1zIHBlciBwYWdlJywgb25DaGFuZ2U6ICgpID0+IHt9IH0pO1xuXG4gIGNvbnN0IGxpc3RzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0xpc3RzIHRvIHBpY2sgZnJvbScpO1xuICB1aS5jaGVja0xpc3QodWkuZmllbGQobGlzdHMsIHsgbGFiZWw6ICdTaG93IGtpbmRzJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogW1xuICAgICAgeyB2YWx1ZTogJ25vdGUnLCB0ZXh0OiAnTm90ZXMnLCBkZXRhaWw6ICdNYXJrZG93biBmaWxlcyBpbiB0aGlzIHByb2plY3QnIH0sXG4gICAgICB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rcycgfSxcbiAgICAgIHsgdmFsdWU6ICdmaWxlJywgdGV4dDogJ0ZpbGVzJywgZGV0YWlsOiAnTm90IHN1cHBvcnRlZCB5ZXQnLCBkaXNhYmxlZDogdHJ1ZSB9LFxuICAgIF0sXG4gICAgdmFsdWU6IFsnbm90ZScsICdsaW5rJ10sXG4gIH0pO1xuICB1aS5jaG9pY2VMaXN0KHVpLmZpZWxkKGxpc3RzLCB7IGxhYmVsOiAnT3BlbiBpdGVtcyBpbicsIGZpbGw6IHRydWUgfSkuY29udHJvbCwge1xuICAgIGluZGljYXRvcjogJ3JhZGlvJyxcbiAgICBvcHRpb25zOiBbXG4gICAgICB7IHZhbHVlOiAndGFiJywgdGV4dDogJ0EgbmV3IHRhYicsIGRldGFpbDogJ0tlZXBzIHRoaXMgdmlldyBvcGVuJywgaWNvbjogJ3BsdXMtc3F1YXJlJywgdGFnOiAnRGVmYXVsdCcsIGtleTogJzEnIH0sXG4gICAgICB7IHZhbHVlOiAnc3BsaXQnLCB0ZXh0OiAnQSBzcGxpdCcsIGljb246ICdjb2x1bW5zLTInLCBrZXk6ICcyJyB9LFxuICAgICAgeyB2YWx1ZTogJ3dpbmRvdycsIHRleHQ6ICdBIG5ldyB3aW5kb3cnLCBpY29uOiAnYXBwLXdpbmRvdycsIGtleTogJzMnLCBkaXNhYmxlZDogdHJ1ZSB9LFxuICAgIF0sXG4gICAgdmFsdWU6ICd0YWInLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG5cbiAgY29uc3QgZ3JpZHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSWNvbiBhbmQgY29sb3VyIGdyaWRzJyk7XG4gIHVpLnBpY2tlckdyaWQodWkuZmllbGQoZ3JpZHMsIHsgbGFiZWw6ICdJY29uJywgZmlsbDogdHJ1ZSB9KS5jb250cm9sLCB7XG4gICAgb3B0aW9uczogWydmb2xkZXInLCAnc3RhcicsICdib29rJywgJ211c2ljJywgJ2NvZGUnXS5tYXAoKG5hbWUpID0+ICh7IHZhbHVlOiBuYW1lLCBsYWJlbDogbmFtZSwgaWNvbjogbmFtZSB9KSksXG4gICAgdmFsdWU6ICdmb2xkZXInLFxuICAgIG9uQ2hhbmdlOiAoKSA9PiB7fSxcbiAgfSk7XG4gIHVpLnBpY2tlckdyaWQodWkuZmllbGQoZ3JpZHMsIHsgbGFiZWw6ICdDb2xvdXInLCBmaWxsOiB0cnVlIH0pLmNvbnRyb2wsIHtcbiAgICBvcHRpb25zOiBbJ3JlZCcsICdvcmFuZ2UnLCAnZ3JlZW4nLCAnYmx1ZScsICdwdXJwbGUnXS5tYXAoKG5hbWUpID0+ICh7IHZhbHVlOiBuYW1lLCBsYWJlbDogbmFtZSwgY29sb3I6IGB2YXIoLS1jb2xvci0ke25hbWV9KWAgfSkpLFxuICAgIHZhbHVlOiAnYmx1ZScsXG4gICAgb25DaGFuZ2U6ICgpID0+IHt9LFxuICB9KTtcblxuICBjb25zdCBjb21wb3NlID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0NvbXBvc2VyJyk7XG4gIHVpLmNvbXBvc2VyKGNvbXBvc2UsIHtcbiAgICBwbGFjZWhvbGRlcjogJ0FkZCBhIGNvbW1lbnQnLCBoaW50OiAnRW50ZXIgc2VuZHMsIFNoaWZ0K0VudGVyIHN0YXJ0cyBhIG5ldyBsaW5lLicsXG4gICAgb25BdHRhY2g6ICgpID0+IFt7IG5hbWU6ICdub3Rlcy5tZCcgfV0sXG4gICAgb25TdWJtaXQ6ICh0ZXh0KSA9PiB2b2lkIHVpLm5vdGljZShgU2VudDogJHt0ZXh0fWApLFxuICB9KTtcblxuICAvLyBNYXJrZG93biB0aGF0IGlzIG5vdCBhIGZpbGUgaXMgd3JpdHRlbiBpbiB0aGUgYXBwJ3Mgb3duIGVkaXRvciwgbm90IGluIGEgdGV4dCBib3guXG4gIGNvbnN0IG1hcmtkb3duID0gdWkuZmllbGQodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ01hcmtkb3duJyksIHsgbGFiZWw6ICdOb3RlcycsIGhpbnQ6ICdNYXJrZG93biB3b3Jrcy4nLCBmaWxsOiB0cnVlIH0pO1xuICBjb25zdCBub3RlcyA9IHVpLm1hcmtkb3duRmllbGQoYXBwLCBtYXJrZG93bi5jb250cm9sLCB7IHZhbHVlOiAnUmVhZCB0aGUgKipmaXJzdCoqIGNoYXB0ZXIuXFxuXFxuLSBbIF0gdGFrZSBub3RlcycsIHJvd3M6IDMgfSk7XG4gIHJldHVybiAoKSA9PiBub3Rlcy5kZXN0cm95KCk7XG59XG4iLCAiLy8gQSB0b29sYmFyIG92ZXIgdGhlIGl0ZW1zLCBzaG93biBhcyBncm91cGVkIGxpc3Qgcm93cyBvciBhcyBhIHRhYmxlLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBTVEFUVVNFUywgc3RhdHVzT2YsIHR5cGUgSXRlbSB9IGZyb20gJy4uL2RhdGEnO1xuaW1wb3J0IHsgaXRlbU1lbnUsIGl0ZW1UYWJsZSwgb3Blbkl0ZW0gfSBmcm9tICcuLi9pdGVtLXBhcnRzJztcbmltcG9ydCB0eXBlIFNhbXBsZURlc2lnblN5c3RlbVBsdWdpbiBmcm9tICcuLi9tYWluJztcblxuZXhwb3J0IGludGVyZmFjZSBJdGVtRmlsdGVyIHtcbiAgcXVlcnk6IHN0cmluZztcbiAga2luZDogc3RyaW5nO1xuICBsYXlvdXQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJdGVtcyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBmaWx0ZXI6IEl0ZW1GaWx0ZXIpOiB2b2lkIHtcbiAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBsYWJlbDogJ0l0ZW0gZmlsdGVycycgfSk7XG4gIHVpLnNlYXJjaElucHV0KGJhciwge1xuICAgIHBsYWNlaG9sZGVyOiAnU2VhcmNoIGl0ZW1zJywgdmFsdWU6IGZpbHRlci5xdWVyeSxcbiAgICBvblNlYXJjaDogKHEpID0+IHtcbiAgICAgIGZpbHRlci5xdWVyeSA9IHE7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIHVpLmRyb3Bkb3duKGJhciwge1xuICAgIGxhYmVsOiAnS2luZCcsIGNvbXBhY3Q6IHRydWUsIHZhbHVlOiBmaWx0ZXIua2luZCxcbiAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ2FsbCcsIHRleHQ6ICdBbGwga2luZHMnIH0sIHsgdmFsdWU6ICdub3RlJywgdGV4dDogJ05vdGVzJyB9LCB7IHZhbHVlOiAnbGluaycsIHRleHQ6ICdMaW5rcycgfV0sXG4gICAgb25DaGFuZ2U6IChraW5kKSA9PiB7XG4gICAgICBmaWx0ZXIua2luZCA9IGtpbmQ7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIHVpLnNlZ21lbnRlZChiYXIsIHtcbiAgICBsYWJlbDogJ1ZpZXc6JywgdmFsdWU6IGZpbHRlci5sYXlvdXQsXG4gICAgb3B0aW9uczogW3sgdmFsdWU6ICdsaXN0JywgdGV4dDogJ0xpc3QnIH0sIHsgdmFsdWU6ICd0YWJsZScsIHRleHQ6ICdUYWJsZScgfV0sXG4gICAgb25DaGFuZ2U6IChsYXlvdXQpID0+IHtcbiAgICAgIGZpbHRlci5sYXlvdXQgPSBsYXlvdXQ7XG4gICAgICBkcmF3KCk7XG4gICAgfSxcbiAgfSk7XG4gIC8vIGBoZWwtdG9vbGJhci1lbmRgIHB1c2hlcyBhIGJ1dHRvbiB0byB0aGUgZmFyIGVuZCBvZiBhIHRvb2xiYXIuXG4gIHVpLmJ1dHRvbihiYXIsIHsgdGV4dDogJ0FkZCBpdGVtJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHBsdWdpbi5hZGRJdGVtKCkgfSkuZWwuY2xhc3NMaXN0LmFkZCgnaGVsLXRvb2xiYXItZW5kJyk7XG5cbiAgY29uc3QgbGlzdCA9IGVsLmNyZWF0ZURpdigpO1xuICBjb25zdCBkcmF3ID0gKCk6IHZvaWQgPT4ge1xuICAgIGxpc3QuZW1wdHkoKTtcbiAgICBjb25zdCBxID0gZmlsdGVyLnF1ZXJ5LnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgaXRlbXMgPSBwbHVnaW4uZGF0YS5pdGVtcy5maWx0ZXIoKGkpID0+IGkubmFtZS50b0xvd2VyQ2FzZSgpLmluY2x1ZGVzKHEpICYmIChmaWx0ZXIua2luZCA9PT0gJ2FsbCcgfHwgaS5raW5kID09PSBmaWx0ZXIua2luZCkpO1xuICAgIGlmICghaXRlbXMubGVuZ3RoKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKGxpc3QsIHBsdWdpbi5kYXRhLml0ZW1zLmxlbmd0aCA/ICdObyBpdGVtcyBtYXRjaC4nIDogJ05vIGl0ZW1zIHlldC4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGZpbHRlci5sYXlvdXQgPT09ICd0YWJsZScpIGl0ZW1UYWJsZShsaXN0LCBwbHVnaW4sIGl0ZW1zKTtcbiAgICBlbHNlIGRyYXdHcm91cHMobGlzdCwgcGx1Z2luLCBpdGVtcyk7XG4gIH07XG4gIGRyYXcoKTtcbn1cblxuZnVuY3Rpb24gZHJhd0dyb3VwcyhlbDogSFRNTEVsZW1lbnQsIHBsdWdpbjogU2FtcGxlRGVzaWduU3lzdGVtUGx1Z2luLCBpdGVtczogSXRlbVtdKTogdm9pZCB7XG4gIGNvbnN0IGRldGFpbGVkID0gcGx1Z2luLmRhdGEuZGVuc2l0eSA9PT0gJ2RldGFpbGVkJztcbiAgZm9yIChjb25zdCBzdGF0dXMgb2YgU1RBVFVTRVMpIHtcbiAgICBjb25zdCByb3dzID0gaXRlbXMuZmlsdGVyKChpKSA9PiBpLnN0YXR1cyA9PT0gc3RhdHVzLmlkKTtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSBjb250aW51ZTtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogc3RhdHVzLnRleHQsIGNvdW50OiByb3dzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2Ygcm93cykge1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICAgIHRpdGxlOiBpdGVtLm5hbWUsXG4gICAgICAgIGRvdDogeyB0b25lOiBzdGF0dXNPZihpdGVtKS50b25lLCBsYWJlbDogc3RhdHVzT2YoaXRlbSkudGV4dCB9LFxuICAgICAgICB0YWc6IGl0ZW0ucGlubmVkID8gJ1Bpbm5lZCcgOiB1bmRlZmluZWQsXG4gICAgICAgIG1ldGE6IGl0ZW0ua2luZCxcbiAgICAgICAgLy8gVGhlIGRldGFpbGVkIGRlbnNpdHkgYWRkcyBhIHNlY29uZCBsaW5lIGFuZCBhIGxpbmUgb2YgY2hpcHMuXG4gICAgICAgIHN1YjogZGV0YWlsZWQgPyBgJHtzdGF0dXNPZihpdGVtKS50ZXh0fSBcdTAwQjcgYWRkZWQgZnJvbSB0aGUgc2FtcGxlYCA6IHVuZGVmaW5lZCxcbiAgICAgICAgY2hpcHM6IGRldGFpbGVkICYmIGl0ZW0ucGlubmVkID8gW3sgdGV4dDogJ3Bpbm5lZCcsIHRvbmU6ICdhY2NlbnQnIH0sIGl0ZW0ua2luZF0gOiB1bmRlZmluZWQsXG4gICAgICAgIGFjdGlvbnM6IFt7IGljb246ICdwZW5jaWwnLCBsYWJlbDogJ1JlbmFtZScsIGlkOiAncmVuYW1lJywgb25DbGljazogKCkgPT4gdm9pZCBwbHVnaW4ucmVuYW1lKGl0ZW0pIH1dLFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5JdGVtKHBsdWdpbiwgaXRlbSksXG4gICAgICAgIG1lbnU6ICgpID0+IGl0ZW1NZW51KHBsdWdpbiwgaXRlbSksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBQYXJ0cyB0aGF0IHRlbGwgdGhlIHVzZXIgaG93IHRoaW5ncyBzdGFuZDogbWVzc2FnZXMsIGxhYmVscywgcmVhZGluZ3MsIGFuZCB3aGF0IHRvIHNob3cgd2l0aCBub3RoaW5nIHRvIHNob3cuXG5pbXBvcnQgeyB1aSwgdHlwZSBUb25lIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY291bnQgfSBmcm9tICcuLi9kYXRhJztcblxuY29uc3QgVE9ORVM6IFRvbmVbXSA9IFsnZGVmYXVsdCcsICdhY2NlbnQnLCAnc3VjY2VzcycsICd3YXJuaW5nJywgJ2RhbmdlciddO1xuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1N0YXR1cyhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgdWkuaGVybyh1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnSGVybycpLCB7XG4gICAgdGl0bGU6ICdQbGFuIHlvdXIgZ2FyZGVuJyxcbiAgICBsZWFkOiAnQmVkcywgc2VlZHMgYW5kIGEgY2FsZW5kYXIsIGZyb20geW91ciBub3Rlcy4nLFxuICAgIGFjdGlvbnM6IFt7IHRleHQ6ICdHZXQgc3RhcnRlZCcsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ0dldCBzdGFydGVkJykgfSwgeyB0ZXh0OiAnU2VlIHByaWNpbmcnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnU2VlIHByaWNpbmcnKSB9XSxcbiAgfSk7XG5cbiAgY29uc3QgY2FsbG91dHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnQ2FsbG91dHMnKTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnaW5mbycsIHRleHQ6ICdJdGVtcyBhcmUgc2F2ZWQgaW4gdGhpcyBwcm9qZWN0LicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2FjY2VudCcsIHRleHQ6ICcyIGl0ZW1zIGFyZSB3YWl0aW5nIGZvciB5b3UuJywgYWN0aW9uOiB7IHRleHQ6ICdSZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHVpLm5vdGljZSgnTm90aGluZyB0byByZXZpZXcuJykgfSB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnc3VjY2VzcycsIHRleHQ6ICdFdmVyeXRoaW5nIGlzIHVwIHRvIGRhdGUuJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnd2FybmluZycsIHRleHQ6ICdUaGlzIGxpbmsgaGFzIG5vdCBiZWVuIGNoZWNrZWQgZm9yIGEgbW9udGguJyB9KTtcbiAgdWkuY2FsbG91dChjYWxsb3V0cywgeyB0b25lOiAnZGFuZ2VyJywgdGV4dDogJ0NvdWxkIG5vdCByZWFjaCB0aGUgc2VydmVyLicgfSk7XG4gIHVpLmNhbGxvdXQoY2FsbG91dHMsIHsgdG9uZTogJ2FjY2VudCcsIHNvbGlkOiB0cnVlLCB0ZXh0OiAnQW4gYWdlbnQgaXMgd2FpdGluZyBvbiB5b3UuJyB9KTtcblxuICAvLyBBIHNldHRpbmdzIHJvdydzIGNvbnRyb2wgYXJlYSBsYXlzIHNtYWxsIHRoaW5ncyBvdXQgc2lkZSBieSBzaWRlLiAoYHVpLnRvb2xiYXJgIGlzIGZvciBjb250cm9scy4pXG4gIGNvbnN0IGxhYmVscyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdCYWRnZXMsIGRvdHMsIGNvdW50cywgY2hpcHMsIGF2YXRhcnMgYW5kIHN3YXRjaGVzJyk7XG4gIGNvbnN0IHJvdyA9IChuYW1lOiBzdHJpbmcpID0+IG5ldyB1aS5zZXR0aW5ncy5yb3cobGFiZWxzKS5zZXROYW1lKG5hbWUpLmNvbnRyb2xFbDtcbiAgdWkuc2V0dGluZ3MudGlwKG5ldyB1aS5zZXR0aW5ncy5yb3cobGFiZWxzKS5zZXROYW1lKCdSb3cgd2l0aCBhIHRpcCcpLnNldERlc2MoJ09ubHkgdGhlIHNob3J0IGxpbmUgc2hvd3MuJykubmFtZUVsLCAnTG9uZyBkZXRhaWwgZ29lcyBpbiB0aGlzIGluZm8gaWNvbi4nKTtcbiAgY29uc3QgYmFkZ2VzID0gcm93KCdCYWRnZXMnKTtcbiAgZm9yIChjb25zdCB0b25lIG9mIFRPTkVTKSB1aS5iYWRnZShiYWRnZXMsIHRvbmUsIHRvbmUpO1xuICBjb25zdCBkb3RzID0gcm93KCdTdGF0dXMgZG90cycpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLnN0YXR1c0RvdChkb3RzLCB0b25lLCB0b25lKTtcbiAgdWkuc3RhdHVzRG90KGRvdHMsICd3YXJuaW5nJywgJ1dhaXRpbmcgZm9yIHlvdScsIHsgcHVsc2U6IHRydWUgfSk7XG4gIGNvbnN0IHdvcmRzID0gcm93KCdTdGF0dXMgdGV4dCcpO1xuICBmb3IgKGNvbnN0IHRvbmUgb2YgVE9ORVMpIHVpLnN0YXR1c1RleHQod29yZHMsIHRvbmUsIHRvbmUpO1xuICBjb25zdCBjb3VudHMgPSByb3coJ0NvdW50cycpO1xuICB1aS5jb3VudEJhZGdlKGNvdW50cywgMywgeyBsYWJlbDogJ3VucmVhZCcgfSk7XG4gIHVpLmNvdW50QmFkZ2UoY291bnRzLCAxMiwgeyBsYWJlbDogJ3dhaXRpbmcnLCB0b25lOiAnZGFuZ2VyJywgaWNvbjogJ2NpcmNsZS1oZWxwJyB9KTtcbiAgY29uc3QgY2hpcHMgPSByb3coJ0NoaXBzJyk7XG4gIHVpLmNoaXAoY2hpcHMsICdwcm9qZWN0Jyk7XG4gIHVpLmNoaXAoY2hpcHMsICdkcmFmdCcsIHsgdG9uZTogJ2FjY2VudCcsIG9uUmVtb3ZlOiAoKSA9PiB7fSB9KTtcbiAgdWkuY2hpcChjaGlwcywgJ2Jyb2tlbicsIHsgdG9uZTogJ2RhbmdlcicgfSk7XG4gIGNvbnN0IHBlb3BsZSA9IHJvdygnQXZhdGFycycpO1xuICBmb3IgKGNvbnN0IHNpemUgb2YgWydzbWFsbCcsICdtZWRpdW0nLCAnbGFyZ2UnXSBhcyBjb25zdCkgdWkuYXZhdGFyKHBlb3BsZSwgeyB0ZXh0OiAnQWRhIExvdmVsYWNlJywgc2l6ZSB9KTtcbiAgdWkuYXZhdGFyKHBlb3BsZSwgeyB0ZXh0OiAnKzMnIH0pO1xuICBjb25zdCB2YWx1ZXMgPSByb3coJ1N3YXRjaGVzJyk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ2NvbG9yJywgdmFsdWU6ICd2YXIoLS1pbnRlcmFjdGl2ZS1hY2NlbnQpJywgbGFiZWw6ICctLWludGVyYWN0aXZlLWFjY2VudCcgfSk7XG4gIHVpLnN3YXRjaCh2YWx1ZXMsIHsga2luZDogJ3JhZGl1cycsIHZhbHVlOiAndmFyKC0tcmFkaXVzLW0pJywgbGFiZWw6ICctLXJhZGl1cy1tJyB9KTtcbiAgdWkuc3dhdGNoKHZhbHVlcywgeyBraW5kOiAnc2hhZG93JywgdmFsdWU6ICd2YXIoLS1zaGFkb3ctcyknLCBsYWJlbDogJy0tc2hhZG93LXMnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdzaXplJywgdmFsdWU6ICd2YXIoLS1zaXplLTQtNiknLCBsYWJlbDogJy0tc2l6ZS00LTYnIH0pO1xuICB1aS5zd2F0Y2godmFsdWVzLCB7IGtpbmQ6ICdmb250LWZhbWlseScsIHZhbHVlOiAndmFyKC0tZm9udC1tb25vc3BhY2UpJywgbGFiZWw6ICctLWZvbnQtbW9ub3NwYWNlJyB9KTtcblxuICBjb25zdCByZWFkaW5ncyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdNZXRlcnMnKTtcbiAgY29uc3QgaW5saW5lID0gbmV3IHVpLnNldHRpbmdzLnJvdyhyZWFkaW5ncykuc2V0TmFtZSgnSW5saW5lJykuY29udHJvbEVsO1xuICB1aS5tZXRlcihpbmxpbmUsIHsgbGFiZWw6ICdTdG9yYWdlJywgdmFsdWU6IDMwLCB0ZXh0OiAnMzAlJywgdG9uZTogJ3N1Y2Nlc3MnIH0pO1xuICB1aS5tZXRlcihpbmxpbmUsIHsgbGFiZWw6ICdRdW90YScsIHZhbHVlOiA3NSwgdGV4dDogJzc1JScsIHRvbmU6ICd3YXJuaW5nJyB9KTtcbiAgdWkubWV0ZXIocmVhZGluZ3MsIHsgbGF5b3V0OiAnc3RhY2tlZCcsIGxhYmVsOiAnTW9udGhseSBidWRnZXQnLCB2YWx1ZTogOTYsIHRleHQ6ICckNDggb2YgJDUwJywgc3ViOiAncmVzZXRzIGluIDMgZGF5cycsIHRvbmU6ICdkYW5nZXInIH0pO1xuXG4gIGNvbnN0IGFkZGVkID0gWzIsIDUsIDMsIDAsIDYsIDgsIDQsIDcsIDEsIDldLm1hcCgodmFsdWUsIGkpID0+ICh7IGRheTogYE5vdiAke2kgKyAxMn1gLCB2YWx1ZSB9KSk7XG4gIGNvbnN0IGNoYXJ0ID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0JhciBjaGFydCcpO1xuICB1aS5iYXJDaGFydChjaGFydCwge1xuICAgIGxhYmVsOiAnSXRlbXMgYWRkZWQgcGVyIGRheScsXG4gICAgYnVja2V0czogYWRkZWQubWFwKCh7IGRheSwgdmFsdWUgfSkgPT4gKHsga2V5OiBkYXksIHZhbHVlLCB0aXRsZTogYCR7ZGF5fTogJHtjb3VudCh2YWx1ZSwgJ2l0ZW0nKX1gIH0pKSxcbiAgfSk7XG4gIC8vIEEgY2hhcnQgaXMgcmVhZCBhcyBvbmUgaW1hZ2U6IHB1dCB0aGUgZmlndXJlcyB0aGF0IG1hdHRlciBpbiB0ZXh0IGJlc2lkZSBpdC5cbiAgY29uc3QgbW9zdCA9IGFkZGVkLnJlZHVjZSgoYSwgYikgPT4gKGIudmFsdWUgPiBhLnZhbHVlID8gYiA6IGEpKTtcbiAgY29uc3QgdG90YWwgPSBhZGRlZC5yZWR1Y2UoKHN1bSwgZCkgPT4gc3VtICsgZC52YWx1ZSwgMCk7XG4gIHVpLnN0YXR1c1RleHQoY2hhcnQsIGAke2NvdW50KHRvdGFsLCAnaXRlbScpfSBhZGRlZDsgdGhlIG1vc3QsICR7bW9zdC52YWx1ZX0sIG9uICR7bW9zdC5kYXl9LmApO1xuXG4gIGNvbnN0IHdhaXRpbmcgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnTG9hZGluZycpO1xuICB1aS5sb2FkaW5nU3RhdGUod2FpdGluZywgJ0xvYWRpbmcgaXRlbXNcdTIwMjYnKTtcbiAgdWkubG9hZGluZ1N0YXRlKHdhaXRpbmcsICdJbXBvcnRpbmcnLCB7IHByb2dyZXNzOiAwLjQgfSk7XG4gIC8vIEEgdmlldyB0aGF0IHJlZHJhd3Mgd2hpbGUgaXQgd2FpdHMga2VlcHMgb25lIGxpbmUsIHNvIHRoZSBkZWxheSBiZWZvcmUgaXQgc2hvd3MgaXMgbm90IHN0YXJ0ZWQgYWdhaW4uXG4gIHVpLmxvYWRpbmdMaW5lKCkuZHJhdyh3YWl0aW5nLCAnUmVhZGluZyBpdGVtc1x1MjAyNicpO1xuXG4gIHVpLmVtcHR5U3RhdGUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0VtcHR5IHN0YXRlJyksICdObyBpdGVtcyB5ZXQuJyk7XG4gIHVpLmVycm9yU3RhdGUodWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0Vycm9yIHN0YXRlJyksICdDb3VsZCBub3QgbG9hZCB0aGUgaXRlbXMuJywgKCkgPT4gdm9pZCB1aS5ub3RpY2UoJ1RyeWluZyBhZ2Fpbi4nKSk7XG4gIGNvbnN0IHNtYWxsID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ0lubGluZSBzdGF0ZXMsIGZvciBhIHNldHRpbmdzIGxpc3QnKTtcbiAgdWkuZW1wdHlTdGF0ZShzbWFsbCwgJ05vIGFjY291bnRzIHlldC4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICB1aS5lcnJvclN0YXRlKHNtYWxsLCAnQ291bGQgbm90IGNvbm5lY3QuJywgKCkgPT4ge30sIHsgdmFyaWFudDogJ2lubGluZScsIHJldHJ5TGFiZWw6ICdSZWNvbm5lY3QnIH0pO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBR0EsSUFBQUEsbUJBQXVCO0FBR3ZCLElBQUFDLG9CQUEwQzs7O0FDZ0JuQyxJQUFNLFdBQW1GO0FBQUEsRUFDOUYsRUFBRSxJQUFJLFFBQVEsTUFBTSxTQUFTLE1BQU0sVUFBVTtBQUFBLEVBQzdDLEVBQUUsSUFBSSxTQUFTLE1BQU0sU0FBUyxNQUFNLFNBQVM7QUFBQSxFQUM3QyxFQUFFLElBQUksUUFBUSxNQUFNLFFBQVEsTUFBTSxVQUFVO0FBQzlDO0FBR08sSUFBTSxRQUFRLENBQUMsR0FBVyxTQUFpQixHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsTUFBTSxJQUFJLEtBQUssR0FBRztBQUU1RSxJQUFNLFdBQVcsQ0FBQyxTQUFlLFNBQVMsS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLEtBQUssTUFBTSxLQUFLLFNBQVMsQ0FBQztBQUVoRyxJQUFNLE9BQWU7QUFBQSxFQUNuQixFQUFFLElBQUksS0FBSyxNQUFNLGdCQUFnQixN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SyxRQUFRLE1BQU0sSUFBSSxLQUFLLFFBQVEsR0FBRyxJQUFJO0FBQ2hFLFNBQUssS0FBSyxRQUFRO0FBQ2xCLFVBQU0sS0FBSyxLQUFLO0FBQUEsRUFDbEI7QUFBQSxFQUVBLE1BQU0sT0FBTyxNQUEyQjtBQUN0QyxVQUFNLE9BQU8sTUFBTSxxQkFBRyxPQUFPLEtBQUssS0FBSztBQUFBLE1BQ3JDLE9BQU87QUFBQSxNQUFlLE9BQU87QUFBQSxNQUFRLE9BQU8sS0FBSztBQUFBLE1BQU0sUUFBUTtBQUFBLE1BQy9ELFVBQVUsQ0FBQyxNQUFPLEVBQUUsS0FBSyxJQUFJLE9BQU87QUFBQSxJQUN0QyxDQUFDO0FBQ0QsUUFBSSxTQUFTLEtBQU07QUFDbkIsU0FBSyxPQUFPLEtBQUssS0FBSztBQUN0QixVQUFNLEtBQUssS0FBSztBQUFBLEVBQ2xCO0FBQUEsRUFFQSxNQUFNLE9BQU8sTUFBMkI7QUFDdEMsU0FBSyxLQUFLLFFBQVEsS0FBSyxLQUFLLE1BQU0sT0FBTyxDQUFDLE1BQU0sRUFBRSxPQUFPLEtBQUssRUFBRTtBQUNoRSxVQUFNLEtBQUssS0FBSztBQUNoQix5QkFBRyxPQUFPLFdBQVcsS0FBSyxJQUFJLElBQUksRUFBRSxNQUFNLFVBQVUsQ0FBQztBQUFBLEVBQ3ZEO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJuYW1lIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiXQp9Cg==
