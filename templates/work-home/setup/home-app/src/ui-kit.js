// @helenite/ui-kit 0.1.0, bundled by create-helenite. Do not edit; to update it, scaffold a new app and copy its ui-kit.js.
// packages/ui/src/icons.ts
var defaultRenderer = (el2, name) => {
  el2.dataset.icon = name;
};
var renderer = defaultRenderer;
function setIconRenderer(fn) {
  renderer = fn;
}
function renderIcon(el2, name) {
  renderer(el2, name);
}

// packages/ui/src/button.ts
function button(parent, o) {
  const variant = o.variant ?? "default";
  if (variant === "icon" && !o.label) throw new Error("ui.button: an icon button needs a label");
  const el2 = parent.ownerDocument.createElement("button");
  el2.type = "button";
  el2.classList.add("hel-button");
  if (variant !== "default") el2.classList.add(`is-${variant}`);
  if (variant === "primary") el2.classList.add("mod-cta");
  if (variant === "danger") el2.classList.add("mod-warning");
  if (variant === "icon") el2.classList.add("clickable-icon");
  if (o.label) el2.setAttribute("aria-label", o.label);
  if (o.icon) {
    const iconEl = el2.ownerDocument.createElement("span");
    iconEl.classList.add("hel-button-icon");
    renderIcon(iconEl, o.icon);
    el2.appendChild(iconEl);
  }
  let textEl = null;
  const setText = (t) => {
    if (!textEl) {
      textEl = el2.ownerDocument.createElement("span");
      textEl.classList.add("hel-button-text");
      el2.appendChild(textEl);
    }
    textEl.textContent = t;
  };
  if (o.text !== void 0) setText(o.text);
  let disabled = o.disabled ?? false;
  let busy = false;
  const sync = () => {
    el2.disabled = disabled || busy;
  };
  const setDisabled = (d) => {
    disabled = d;
    sync();
  };
  const setBusy = (b) => {
    busy = b;
    el2.classList.toggle("is-busy", b);
    if (b) el2.setAttribute("aria-busy", "true");
    else el2.removeAttribute("aria-busy");
    sync();
  };
  const setPressed = (p2) => {
    el2.classList.toggle("is-active", p2);
    el2.setAttribute("aria-pressed", String(p2));
  };
  if (o.pressed !== void 0) setPressed(o.pressed);
  if (o.armed) el2.classList.add("is-armed");
  sync();
  if (o.draggable) {
    el2.setAttribute("draggable", "true");
    el2.addEventListener("dragstart", () => el2.classList.add("is-dragging"));
    el2.addEventListener("dragend", () => el2.classList.remove("is-dragging"));
  }
  el2.addEventListener("click", (e) => {
    if (busy || !o.onClick) return;
    const result = o.onClick(e);
    if (result && typeof result.then === "function") {
      setBusy(true);
      result.then(
        () => setBusy(false),
        (err) => {
          setBusy(false);
          console.error(err);
        }
      );
    }
  });
  parent.appendChild(el2);
  return { el: el2, setText, setDisabled, setBusy, setPressed };
}

// packages/ui/src/segmented.ts
var labelCounter = 0;
function segmented(parent, o) {
  const doc = parent.ownerDocument;
  const el2 = doc.createElement("div");
  el2.classList.add("hel-segmented");
  el2.setAttribute("role", "group");
  if (o.label) {
    const label = doc.createElement("span");
    label.classList.add("hel-segmented-label");
    label.id = `hel-segmented-label-${++labelCounter}`;
    el2.setAttribute("aria-labelledby", label.id);
    label.textContent = o.label;
    el2.appendChild(label);
  } else if (o.ariaLabel) {
    el2.setAttribute("aria-label", o.ariaLabel);
  } else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) {
    el2.setAttribute("aria-labelledby", parent.dataset.labelledby);
  }
  let current2 = o.value;
  const buttons = /* @__PURE__ */ new Map();
  const paint = () => {
    for (const [value, b] of buttons) b.setAttribute("aria-pressed", String(value === current2));
  };
  for (const opt of o.options) {
    const b = doc.createElement("button");
    b.type = "button";
    b.classList.add("hel-segment");
    if (opt.icon) {
      b.classList.add("is-icon");
      b.setAttribute("aria-label", opt.text);
      const icon = doc.createElement("span");
      icon.classList.add("hel-segment-icon");
      renderIcon(icon, opt.icon);
      b.appendChild(icon);
    } else b.textContent = opt.text;
    b.addEventListener("click", () => {
      if (opt.value === current2) return;
      current2 = opt.value;
      paint();
      o.onChange(opt.value);
    });
    buttons.set(opt.value, b);
    el2.appendChild(b);
  }
  paint();
  parent.appendChild(el2);
  return {
    el: el2,
    setValue(v) {
      current2 = v;
      paint();
    }
  };
}

// packages/ui/src/states.ts
function make(parent, tag, cls, text) {
  const el2 = parent.ownerDocument.createElement(tag);
  el2.classList.add(...cls);
  if (text !== void 0) el2.textContent = text;
  parent.appendChild(el2);
  return el2;
}
var EMPTY_VARIANT = {
  centered: [],
  inline: ["is-inline", "setting-item-description"],
  pane: ["is-pane", "pane-empty"]
};
function emptyState(parent, text, o = {}) {
  return make(parent, "div", ["hel-empty", ...EMPTY_VARIANT[o.variant ?? "centered"]], text);
}
function loadingState(parent, text = "Loading\u2026", o = {}) {
  const el2 = make(parent, "div", ["hel-loading"]);
  el2.setAttribute("role", "status");
  if (o.delayMs !== void 0) el2.style.setProperty("--hel-loading-delay", `${Math.max(0, o.delayMs)}ms`);
  make(el2, "span", ["hel-spinner"]).setAttribute("aria-hidden", "true");
  make(el2, "span", ["hel-loading-text"], text);
  const bar = make(el2, "div", ["hel-progress"]);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-label", text);
  const fill = make(bar, "div", ["hel-progress-fill"]);
  el2.setProgress = (p2) => {
    const on = p2 !== void 0 && Number.isFinite(p2);
    el2.classList.toggle("is-determinate", on);
    if (on) {
      const pct = Math.round(Math.min(1, Math.max(0, p2)) * 100);
      bar.setAttribute("aria-valuenow", String(pct));
      fill.style.width = `${pct}%`;
    } else {
      bar.removeAttribute("aria-valuenow");
      fill.style.removeProperty("width");
    }
  };
  el2.setProgress(o.progress);
  return el2;
}
function loadingLine() {
  let key;
  let since = 0;
  return {
    draw(parent, text = "Loading\u2026", o = {}) {
      const now = Date.now();
      const wait = o.key ?? text;
      if (wait !== key) {
        key = wait;
        since = now;
      }
      return loadingState(parent, text, { ...o, delayMs: Math.max(0, (o.delayMs ?? 200) - (now - since)) });
    },
    clear() {
      key = void 0;
    }
  };
}
function errorState(parent, text, retry, o = {}) {
  const variant = o.variant ?? "centered";
  const el2 = make(parent, "div", ["hel-error", ...variant === "centered" ? [] : [`is-${variant}`]]);
  el2.setAttribute("role", "alert");
  make(el2, "span", ["hel-error-text"], text);
  if (retry) button(el2, { text: o.retryLabel ?? "Try again", onClick: () => retry() });
  return el2;
}
function badge(parent, text, tone = "default") {
  return make(parent, "span", ["hel-badge", `is-${tone}`], text);
}
function statusDot(parent, tone, label, o = {}) {
  const el2 = make(parent, "span", ["hel-status-dot", `is-${tone}`]);
  if (o.pulse) el2.classList.add("is-pulse");
  el2.setAttribute("role", "img");
  el2.setAttribute("aria-label", label);
  return el2;
}
function statusText(parent, text, tone = "default") {
  const el2 = make(parent, "span", ["hel-status-text", `is-${tone}`], text);
  let current2 = tone;
  el2.setTone = (t) => {
    el2.classList.remove(`is-${current2}`);
    current2 = t;
    el2.classList.add(`is-${t}`);
  };
  return el2;
}

// packages/ui/src/table.ts
function classes(cell, c2) {
  if (c2.className) cell.classList.add(...c2.className.split(/\s+/).filter(Boolean));
  if (c2.fit) cell.classList.add("is-fit");
  if (c2.align === "end") cell.classList.add("is-end");
  if (c2.truncate) cell.classList.add("is-truncate");
  if (c2.tree) cell.classList.add("is-tree");
}
function table(parent, o) {
  const doc = parent.ownerDocument;
  const el2 = doc.createElement("table");
  el2.classList.add("hel-table");
  if (o.className) el2.classList.add(...o.className.split(/\s+/).filter(Boolean));
  if (o.fixed) el2.classList.add("is-fixed");
  if (o.minWidth) el2.style.minWidth = o.minWidth;
  if (o.columns.some((c2) => c2.width)) {
    const group = el2.appendChild(doc.createElement("colgroup"));
    for (const c2 of o.columns) {
      const col = group.appendChild(doc.createElement("col"));
      col.dataset.col = c2.key;
      if (c2.width) col.style.width = c2.width;
    }
    if (o.actions) group.appendChild(doc.createElement("col"));
  }
  const thead = el2.createTHead();
  const headRow = thead.insertRow();
  const sortHeads = /* @__PURE__ */ new Map();
  for (const c2 of o.columns) {
    const th = doc.createElement("th");
    classes(th, c2);
    let label = th;
    if (c2.sortable) {
      const b = th.appendChild(doc.createElement("button"));
      b.type = "button";
      b.classList.add("hel-table-sort");
      th.addEventListener("click", () => o.onSort?.(c2.key));
      sortHeads.set(c2.key, th);
      label = b.appendChild(doc.createElement("span"));
      label.classList.add("hel-table-sort-label");
      if (c2.headTitle) b.setAttribute("aria-label", c2.headTitle);
    }
    if (c2.head) c2.head(label);
    else label.textContent = c2.title;
    if (c2.headTitle) {
      th.title = c2.headTitle;
      if (!c2.sortable) th.setAttribute("aria-label", c2.headTitle);
    }
    headRow.appendChild(th);
  }
  const setSort = (sort) => {
    for (const [key, th] of sortHeads) {
      if (sort?.key === key) th.setAttribute("aria-sort", sort.dir === "asc" ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    }
  };
  setSort(o.sort);
  if (o.actions) headRow.appendChild(doc.createElement("th")).classList.add("hel-table-actions");
  const tbody = el2.createTBody();
  const span = o.columns.length + (o.actions ? 1 : 0);
  const addRow = (row) => {
    const tr = tbody.insertRow();
    tr.classList.add("hel-table-row");
    if (o.rowData) Object.assign(tr.dataset, o.rowData(row));
    const level2 = o.rowLevel?.(row) ?? 0;
    if (level2 > 0) {
      tr.classList.add("is-nested");
      tr.dataset.level = String(level2);
    }
    if (o.rowMuted?.(row)) tr.classList.add("is-muted");
    for (const c2 of o.columns) {
      const td = tr.insertCell();
      classes(td, c2);
      const state = c2.state?.(row);
      if (state) td.classList.add(`is-${state}`);
      const text = c2.cell(row, td);
      if (typeof text === "string") td.textContent = text;
    }
    if (o.actions) {
      const td = tr.insertCell();
      td.classList.add("hel-table-actions");
      const box = doc.createElement("div");
      box.classList.add("hel-table-buttons");
      td.appendChild(box);
      o.actions(row, box);
    }
    if (o.onRowClick) {
      tr.classList.add("is-clickable");
      tr.addEventListener("click", (e) => {
        if (e.target.closest(".hel-table-actions")) return;
        o.onRowClick(row);
      });
    }
  };
  const render = (rows2, groups2) => {
    tbody.replaceChildren();
    const count = rows2.length + groups2.reduce((n, g) => n + g.rows.length, 0);
    if (count === 0 && o.empty !== void 0) {
      thead.hidden = true;
      const td = tbody.insertRow().insertCell();
      td.colSpan = span;
      emptyState(td, o.empty);
      return;
    }
    thead.hidden = false;
    rows2.forEach(addRow);
    for (const g of groups2) {
      const tr = tbody.insertRow();
      tr.classList.add("hel-table-group");
      const td = tr.insertCell();
      td.colSpan = span;
      if (typeof g.title === "string") td.textContent = g.title;
      else g.title(td);
      g.rows.forEach(addRow);
    }
  };
  let rows = o.rows ?? [];
  let groups = o.groups ?? [];
  render(rows, groups);
  if (o.minWidth) {
    const scroll = parent.appendChild(doc.createElement("div"));
    scroll.classList.add("hel-table-scroll");
    scroll.appendChild(el2);
  } else parent.appendChild(el2);
  return {
    el: el2,
    setSort,
    setRows(r) {
      rows = r;
      groups = [];
      render(rows, groups);
    },
    setGroups(g) {
      groups = g;
      rows = [];
      render(rows, groups);
    }
  };
}

// packages/ui/src/badges.ts
function countBadge(parent, n, o = {}) {
  const max = o.max ?? 9;
  const el2 = make(parent, "span", ["hel-count-badge", `is-${o.tone ?? "accent"}`]);
  if (o.pulse) el2.classList.add("is-pulse");
  if (o.overlay) {
    el2.classList.add("is-overlay");
    parent.classList.add("hel-has-overlay-badge");
  }
  if (o.icon) {
    const icon = make(el2, "span", ["hel-count-badge-icon"]);
    icon.setAttribute("aria-hidden", "true");
    renderIcon(icon, o.icon);
  }
  el2.setAttribute("role", "status");
  const shown = make(el2, "span", []);
  shown.setAttribute("aria-hidden", "true");
  const spoken = make(el2, "span", ["hel-count-badge-spoken"]);
  const set = (count) => {
    const n2 = Math.max(count, 0);
    el2.hidden = n2 === 0;
    shown.textContent = n2 > max ? `${max}+` : String(n2);
    spoken.textContent = o.label ? `${n2} ${o.label}` : String(n2);
  };
  set(n);
  return { el: el2, set };
}
function chip(parent, text, o = {}) {
  const el2 = make(parent, "span", ["hel-chip", `is-${o.tone ?? "default"}`]);
  if (o.icon) {
    const icon = make(el2, "span", ["hel-chip-icon"]);
    icon.setAttribute("aria-hidden", "true");
    renderIcon(icon, o.icon);
  }
  el2.append(text);
  if (o.title) el2.title = o.title;
  if (o.onRemove) {
    const onRemove = o.onRemove;
    const remove = make(el2, "button", ["hel-chip-remove", "clickable-icon"]);
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${text}`);
    renderIcon(remove, "x");
    remove.addEventListener("click", (e) => {
      e.stopPropagation();
      el2.remove();
      onRemove();
    });
  }
  return el2;
}

// packages/ui/src/field.ts
var fieldCounter = 0;
function field(parent, o) {
  const doc = parent.ownerDocument;
  const id = `hel-field-${++fieldCounter}`;
  const el2 = doc.createElement("div");
  el2.classList.add("hel-field");
  if (o.inline) el2.classList.add("is-inline");
  if (o.fill) el2.classList.add("is-fill");
  const label = doc.createElement("label");
  label.classList.add("hel-field-label");
  label.id = `${id}-label`;
  label.textContent = o.label;
  const control = doc.createElement("div");
  control.classList.add("hel-field-control");
  control.dataset.labelledby = label.id;
  el2.append(label, control);
  const described = [];
  let hint = null;
  const makeHint = (text) => {
    const h2 = doc.createElement("div");
    h2.classList.add("hel-field-hint");
    h2.id = `${id}-hint`;
    h2.textContent = text;
    return h2;
  };
  if (o.hint !== void 0) {
    hint = makeHint(o.hint);
    el2.appendChild(hint);
    described.push(hint.id);
  }
  const error = doc.createElement("div");
  error.classList.add("hel-field-error");
  error.id = `${id}-error`;
  error.setAttribute("role", "alert");
  error.hidden = true;
  el2.appendChild(error);
  described.push(error.id);
  control.dataset.describedby = described.join(" ");
  parent.appendChild(el2);
  return {
    el: el2,
    control,
    setHint(text) {
      if (hint) return void (hint.textContent = text);
      hint = makeHint(text);
      el2.insertBefore(hint, error);
      control.dataset.describedby = `${hint.id} ${error.id}`;
      for (const c2 of control.querySelectorAll("[aria-describedby]")) c2.setAttribute("aria-describedby", control.dataset.describedby);
    },
    setError(msg) {
      error.hidden = msg === null;
      error.textContent = msg ?? "";
      el2.classList.toggle("is-invalid", msg !== null);
      for (const c2 of control.querySelectorAll("input, select, textarea")) {
        if (msg === null) c2.removeAttribute("aria-invalid");
        else c2.setAttribute("aria-invalid", "true");
      }
    }
  };
}
function joinField(parent, control) {
  const labelledby = parent.dataset.labelledby;
  if (!parent.classList.contains("hel-field-control") || !labelledby) return;
  if (!control.hasAttribute("aria-label")) control.setAttribute("aria-labelledby", labelledby);
  if (parent.dataset.describedby) control.setAttribute("aria-describedby", parent.dataset.describedby);
  const label = parent.parentElement?.querySelector(":scope > .hel-field-label");
  if (label && !label.htmlFor) {
    control.id ||= `${labelledby}-control`;
    label.htmlFor = control.id;
  }
}

// packages/ui/src/inputs.ts
function input(parent, type, cls, label) {
  const el2 = parent.ownerDocument.createElement("input");
  el2.type = type;
  el2.classList.add(...cls);
  if (label) el2.setAttribute("aria-label", label);
  joinField(parent, el2);
  parent.appendChild(el2);
  return el2;
}
function textInput(parent, o = {}) {
  let el2;
  if (o.multiline) {
    el2 = parent.ownerDocument.createElement("textarea");
    el2.classList.add("hel-input", "is-multiline");
    el2.setAttribute("rows", String(o.rows ?? 3));
    if (o.label) el2.setAttribute("aria-label", o.label);
    if (o.code) {
      el2.classList.add("is-code");
      for (const [k, v] of [["wrap", "off"], ["spellcheck", "false"], ["autocapitalize", "off"], ["autocomplete", "off"], ["autocorrect", "off"]]) el2.setAttribute(k, v);
    }
    joinField(parent, el2);
    parent.appendChild(el2);
  } else {
    el2 = input(parent, o.secret ? "password" : o.type ?? "text", o.secret ? ["hel-input", "is-secret"] : ["hel-input"], o.label);
    if (o.secret) el2.autocomplete = "off";
  }
  if (o.placeholder !== void 0) el2.placeholder = o.placeholder;
  el2.value = o.value ?? "";
  const box = el2;
  box.addEventListener("input", () => o.onInput?.(box.value));
  if (!o.multiline) {
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) o.onEnter?.(box.value);
    });
  }
  return box;
}
function searchInput(parent, o) {
  const doc = parent.ownerDocument;
  const wrap = doc.createElement("div");
  wrap.classList.add("search-input-container");
  parent.appendChild(wrap);
  const placeholder = o.placeholder ?? "Search";
  const el2 = input(wrap, "search", ["hel-input", "hel-search"]);
  if (!parent.classList.contains("hel-field-control")) el2.setAttribute("aria-label", placeholder);
  joinField(parent, el2);
  el2.placeholder = placeholder;
  el2.enterKeyHint = "search";
  el2.spellcheck = false;
  el2.value = o.value ?? "";
  const clear2 = doc.createElement("div");
  clear2.classList.add("search-input-clear-button");
  clear2.setAttribute("aria-label", "Clear search");
  clear2.setAttribute("role", "button");
  clear2.tabIndex = 0;
  wrap.appendChild(clear2);
  let timer;
  const search = () => {
    clearTimeout(timer);
    o.onSearch(el2.value);
  };
  const paint = () => {
    clear2.style.display = el2.value ? "" : "none";
  };
  paint();
  el2.addEventListener("input", () => {
    paint();
    clearTimeout(timer);
    timer = setTimeout(search, o.delayMs ?? 120);
  });
  const reset = () => {
    el2.value = "";
    paint();
    search();
    el2.focus();
  };
  el2.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") search();
    else if (e.key === "Escape" && el2.value) {
      e.preventDefault();
      e.stopPropagation();
      reset();
    }
  });
  clear2.addEventListener("click", reset);
  clear2.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    reset();
  });
  return el2;
}
function sliderFill(el2) {
  const min = Number(el2.min);
  const span = Number(el2.max) - min;
  const pct = span > 0 ? (Number(el2.value) - min) / span * 100 : 0;
  el2.style.setProperty("--hel-fill", `${Math.min(100, Math.max(0, pct))}%`);
}
function sliderValue(slider2, format = String) {
  const el2 = slider2.ownerDocument.createElement("span");
  el2.className = "slider-value";
  el2.setAttribute("aria-hidden", "true");
  slider2.before(el2);
  const update = () => {
    const values = [Number(slider2.min), Number(slider2.max), Number(slider2.value)];
    const longest = values.reduce((n, v) => Math.max(n, format(v).length), 1);
    el2.style.setProperty("--hel-slider-value-chars", String(longest));
    el2.textContent = format(Number(slider2.value));
  };
  update();
  return { el: el2, update };
}
function slider(parent, o) {
  const el2 = input(parent, "range", ["slider", "hel-slider"], o.label);
  el2.min = String(o.min);
  el2.max = String(o.max);
  el2.step = String(o.step ?? 1);
  el2.value = String(o.value);
  sliderFill(el2);
  const readout = o.showValue ? sliderValue(el2, typeof o.showValue === "function" ? o.showValue : String) : null;
  el2.addEventListener("input", () => {
    sliderFill(el2);
    readout?.update();
    o.onChange(Number(el2.value));
  });
  return el2;
}

// packages/ui/src/toggle.ts
function toggle(parent, o) {
  const doc = parent.ownerDocument;
  const el2 = doc.createElement("label");
  el2.classList.add("hel-toggle");
  const input2 = doc.createElement("input");
  input2.type = "checkbox";
  const box = doc.createElement(o.pill ? "span" : "div");
  if (o.pill) {
    el2.classList.add("is-pill");
    box.classList.add("hel-toggle-check");
    box.setAttribute("aria-hidden", "true");
    renderIcon(box, "check");
    el2.append(input2, box);
  } else {
    input2.setAttribute("role", "switch");
    box.classList.add("checkbox-container");
    box.appendChild(input2);
    el2.appendChild(box);
  }
  if (o.hideLabel) input2.setAttribute("aria-label", o.label);
  else {
    const text = doc.createElement("span");
    text.classList.add("hel-toggle-label");
    text.textContent = o.label;
    el2.appendChild(text);
  }
  const setValue = (v) => {
    input2.checked = v;
    box.classList.toggle("is-enabled", v);
    el2.classList.toggle("is-checked", v);
  };
  const setDisabled = (d) => {
    input2.disabled = d;
    box.classList.toggle("is-disabled", d);
    el2.classList.toggle("is-disabled", d);
  };
  setValue(o.value);
  setDisabled(o.disabled ?? false);
  input2.addEventListener("change", () => {
    box.classList.toggle("is-enabled", input2.checked);
    el2.classList.toggle("is-checked", input2.checked);
    o.onChange?.(input2.checked);
  });
  input2.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    input2.click();
  });
  if (parent.classList.contains("hel-field-control")) {
    input2.setAttribute("aria-label", o.label);
    joinField(parent, input2);
  }
  parent.appendChild(el2);
  return { el: el2, setValue, setDisabled };
}

// packages/ui/src/menu.ts
var renderer2 = null;
function setMenuRenderer(fn) {
  renderer2 = fn;
}
function openMenu(items, at, o) {
  renderer2?.(items, at, o);
}

// packages/ui/src/dropdown.ts
var OPEN_KEYS = /* @__PURE__ */ new Set([" ", "Enter", "ArrowDown", "ArrowUp", "F4"]);
var BOUND = /* @__PURE__ */ new WeakSet();
function selectMenu(select) {
  if (BOUND.has(select)) return;
  BOUND.add(select);
  const open = (e) => {
    if (select.disabled) return;
    e.preventDefault();
    select.focus({ preventScroll: true });
    const r = select.getBoundingClientRect();
    openMenu(
      Array.from(select.options).map((o) => ({
        title: o.textContent ?? o.value,
        checked: o.value === select.value,
        disabled: o.disabled,
        onClick: () => {
          if (o.value === select.value) return;
          select.value = o.value;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
      })),
      { x: r.left, y: r.bottom },
      { doc: select.ownerDocument, width: r.width }
    );
  };
  select.addEventListener("mousedown", (e) => {
    if (e.button === 0) open(e);
  });
  select.addEventListener("keydown", (e) => {
    if (e.defaultPrevented) return;
    if (OPEN_KEYS.has(e.key) && !e.metaKey && !e.ctrlKey) open(e);
  });
}
function dropdown(parent, o) {
  const doc = parent.ownerDocument;
  const el2 = doc.createElement("select");
  el2.classList.add("hel-select", "dropdown");
  if (o.compact) el2.classList.add("is-compact");
  if (o.label) el2.setAttribute("aria-label", o.label);
  for (const opt of o.options) {
    const option = doc.createElement("option");
    option.value = opt.value;
    option.textContent = opt.text;
    el2.appendChild(option);
  }
  if (o.value !== void 0) el2.value = o.value;
  el2.addEventListener("change", () => o.onChange?.(el2.value));
  selectMenu(el2);
  joinField(parent, el2);
  parent.appendChild(el2);
  return {
    el: el2,
    setValue(v) {
      el2.value = v;
    },
    setDisabled(d) {
      el2.disabled = d;
    }
  };
}

// packages/ui/src/tabs.ts
function tabs(parent, o) {
  const doc = parent.ownerDocument;
  const el2 = doc.createElement("div");
  el2.classList.add("hel-tabs");
  el2.setAttribute("role", "tablist");
  let current2 = o.value;
  const buttons = /* @__PURE__ */ new Map();
  const badges = /* @__PURE__ */ new Map();
  const paint = () => {
    const focusable = buttons.has(current2) ? current2 : o.tabs[0]?.id;
    for (const [id, b] of buttons) {
      const on = id === current2;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = id === focusable ? 0 : -1;
    }
  };
  const setBadge = (id, n) => {
    const b = buttons.get(id);
    if (!b) return;
    let span = badges.get(id);
    if (!span) {
      span = doc.createElement("span");
      span.classList.add("hel-tab-badge");
      b.appendChild(span);
      badges.set(id, span);
    }
    span.textContent = String(n);
    span.hidden = n <= 0;
  };
  const select = (id, focus) => {
    if (!buttons.has(id)) return;
    if (focus) buttons.get(id).focus();
    if (id === current2) return;
    current2 = id;
    paint();
    o.onSelect(id);
  };
  for (const t of o.tabs) {
    const b = doc.createElement("button");
    b.type = "button";
    b.classList.add("hel-tab");
    b.setAttribute("role", "tab");
    b.dataset.tab = t.id;
    b.textContent = t.text;
    b.addEventListener("click", () => select(t.id, false));
    buttons.set(t.id, b);
    el2.appendChild(b);
    if (t.badge !== void 0) setBadge(t.id, t.badge);
  }
  el2.addEventListener("keydown", (e) => {
    const ids = o.tabs.map((t) => t.id);
    const i = ids.indexOf(current2);
    const n = ids.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    select(ids[next], true);
  });
  paint();
  parent.appendChild(el2);
  return {
    el: el2,
    setValue(id) {
      if (!buttons.has(id)) return;
      current2 = id;
      paint();
    },
    setBadge
  };
}

// packages/ui/src/toolbar.ts
function toolbar(parent, o = {}) {
  const el2 = parent.ownerDocument.createElement("div");
  el2.classList.add("hel-toolbar");
  if (o.sticky) el2.classList.add("is-sticky");
  el2.setAttribute("role", "toolbar");
  if (o.label) el2.setAttribute("aria-label", o.label);
  parent.appendChild(el2);
  return el2;
}

// packages/ui/src/check-list.ts
var checkCounter = 0;
function checkList(parent, o) {
  const el2 = make(parent, "div", ["hel-check-list"]);
  el2.setAttribute("role", "group");
  if (o.label) el2.setAttribute("aria-label", o.label);
  else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) el2.setAttribute("aria-labelledby", parent.dataset.labelledby);
  const boxes = [];
  for (const opt of o.options) {
    const id = `hel-check-${++checkCounter}`;
    const row = make(el2, "label", ["hel-check"]);
    const box = make(row, "input", []);
    box.type = "checkbox";
    box.checked = o.value.includes(opt.value);
    box.dataset.value = opt.value;
    const body = make(row, "span", ["hel-check-body"]);
    make(body, "span", ["hel-check-text"], opt.text);
    if (opt.detail !== void 0) {
      const detail = make(body, "span", ["hel-check-detail"], opt.detail);
      detail.id = `${id}-detail`;
      box.setAttribute("aria-describedby", detail.id);
    }
    if (opt.disabled) {
      box.disabled = true;
      row.classList.add("is-disabled");
    }
    box.addEventListener("change", () => o.onChange?.(value()));
    boxes.push([opt.value, box]);
  }
  const value = () => boxes.filter(([, b]) => b.checked).map(([v]) => v);
  return {
    el: el2,
    value,
    setValue(v) {
      for (const [val, b] of boxes) b.checked = v.includes(val);
    }
  };
}

// packages/ui/src/choice-list.ts
var LONG_DETAIL = 60;
function setOpen(row, open) {
  row.classList.toggle("is-open", open);
  row.querySelector(".hel-choice-detail")?.classList.toggle("is-clamped", !open);
  row.setAttribute("aria-expanded", String(open));
}
function choiceList(parent, o) {
  const el2 = make(parent, "div", ["hel-choice-list"]);
  el2.setAttribute("role", "listbox");
  if (o.label) el2.setAttribute("aria-label", o.label);
  else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) el2.setAttribute("aria-labelledby", parent.dataset.labelledby);
  if (o.multi) {
    el2.classList.add("is-multi");
    el2.setAttribute("aria-multiselectable", "true");
  }
  const toSet = (v) => new Set(v === void 0 ? [] : o.multi ? v : [v]);
  let selected = toSet(o.value);
  const rows = [];
  const paint = () => {
    for (const [opt, row] of rows) {
      const on = selected.has(opt.value);
      row.classList.toggle("is-selected", on);
      row.setAttribute("aria-selected", String(on));
    }
  };
  const pick = (opt) => {
    if (opt.disabled) return;
    if (o.multi) {
      if (selected.has(opt.value)) selected.delete(opt.value);
      else selected.add(opt.value);
      paint();
      o.onChange(o.options.map((x) => x.value).filter((v) => selected.has(v)));
    } else {
      selected = /* @__PURE__ */ new Set([opt.value]);
      paint();
      o.onChange(opt.value);
    }
  };
  const indicator = o.indicator ?? "none";
  for (const opt of o.options) {
    const holder = opt.trailing ? make(el2, "div", ["hel-choice-item"]) : el2;
    const row = make(holder, "div", ["hel-choice"]);
    row.setAttribute("role", "option");
    row.dataset.value = String(opt.value);
    row.tabIndex = opt.disabled ? -1 : 0;
    if (indicator !== "none") make(row, "span", ["hel-choice-indicator", `is-${indicator}`]).setAttribute("aria-hidden", "true");
    if (opt.icon) renderIcon(make(row, "span", ["hel-choice-icon"]), opt.icon);
    const body = make(row, "div", ["hel-choice-body"]);
    const title = make(body, "div", ["hel-choice-title"]);
    make(title, "span", ["hel-choice-text"], opt.text);
    if (opt.tag) badge(title, opt.tag, "accent").classList.add("hel-choice-tag");
    if (opt.detail) {
      const detail = make(body, "div", ["hel-choice-detail"], opt.detail);
      if (opt.detail.length > LONG_DETAIL || opt.detail.includes("\n")) {
        detail.classList.add("is-clamped");
        row.classList.add("is-expandable");
        const more = make(row, "span", ["hel-choice-more"]);
        more.setAttribute("aria-hidden", "true");
        renderIcon(more, "chevron-down");
        more.addEventListener("click", (e) => {
          e.stopPropagation();
          setOpen(row, !row.classList.contains("is-open"));
        });
      }
    }
    if (opt.preview) opt.preview(make(body, "div", ["hel-choice-preview"]));
    if (opt.badge) badge(row, opt.badge.text, opt.badge.tone).classList.add("hel-choice-badge");
    if (opt.key) make(row, "kbd", ["hel-choice-key"], opt.key);
    if (opt.trailing) opt.trailing(make(holder, "div", ["hel-choice-extra"]));
    if (opt.disabled) {
      row.classList.add("is-disabled");
      row.setAttribute("aria-disabled", "true");
    }
    row.addEventListener("click", () => pick(opt));
    rows.push([opt, row]);
  }
  el2.addEventListener("keydown", (e) => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const current2 = rows.find(([, r]) => r === e.target);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!current2) return;
      e.preventDefault();
      const enabled = rows.filter(([x]) => !x.disabled).map(([, r]) => r);
      enabled[enabled.indexOf(current2[1]) + (e.key === "ArrowDown" ? 1 : -1)]?.focus({ preventScroll: true });
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && current2) {
      e.preventDefault();
      pick(current2[0]);
      return;
    }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && current2?.[1].classList.contains("is-expandable")) {
      e.preventDefault();
      setOpen(current2[1], e.key === "ArrowRight");
      return;
    }
    const keyed = rows.find(([x]) => x.key !== void 0 && x.key.toLowerCase() === e.key.toLowerCase());
    if (keyed && !keyed[0].disabled) {
      e.preventDefault();
      keyed[1].focus({ preventScroll: true });
      pick(keyed[0]);
    }
  });
  paint();
  return {
    el: el2,
    setValue(v) {
      selected = toSet(v);
      paint();
    }
  };
}

// packages/ui/src/fields.ts
var labelCounter2 = 0;
function el(parent, tag, cls, text) {
  const e = parent.ownerDocument.createElement(tag);
  if (cls) e.className = cls;
  if (text !== void 0) e.textContent = text;
  parent.appendChild(e);
  return e;
}
function drawFields(parent, fields) {
  const read = {};
  let first = null;
  for (const f of fields) {
    const row = el(parent, "div", "hel-modal-field");
    row.dataset.field = f.id;
    if (f.kind === "checkbox") {
      const label2 = el(row, "label", "hel-modal-check");
      const cb = el(label2, "input", "");
      cb.type = "checkbox";
      cb.checked = f.value ?? false;
      el(label2, "span", "", f.label);
      if (f.detail !== void 0) {
        const detail = el(row, "div", "hel-check-detail", f.detail);
        detail.id = `hel-modal-${++labelCounter2}-detail`;
        cb.setAttribute("aria-describedby", detail.id);
      }
      read[f.id] = () => cb.checked;
      first ??= cb;
      continue;
    }
    const label = f.label ? el(row, "label", "hel-modal-label", f.label) : null;
    if (label) label.id = `hel-modal-${++labelCounter2}-label`;
    if (f.kind === "text") {
      const input2 = el(row, "input", "hel-modal-input");
      input2.type = f.secret ? "password" : "text";
      input2.value = f.value ?? "";
      if (f.placeholder) input2.placeholder = f.placeholder;
      if (label) input2.setAttribute("aria-labelledby", label.id);
      read[f.id] = () => input2.value;
      first ??= input2;
    } else if (f.kind === "select") {
      const sel = el(row, "select", "dropdown");
      for (const opt of f.options) {
        const oe = el(sel, "option", "", opt.label);
        oe.value = opt.value;
      }
      sel.value = f.value ?? f.options[0]?.value ?? "";
      if (label) sel.setAttribute("aria-labelledby", label.id);
      read[f.id] = () => sel.value;
      first ??= sel;
    } else if (f.kind === "multi") {
      const list2 = checkList(row, { options: f.options.map((x) => ({ value: x.value, text: x.label, detail: x.detail, disabled: x.disabled })), value: f.value ?? [] });
      if (label) list2.el.setAttribute("aria-labelledby", label.id);
      read[f.id] = () => list2.value();
      first ??= list2.el.querySelector("input:not(:disabled)");
    } else {
      let value = f.value ?? "";
      const list2 = choiceList(row, {
        options: f.options.map((x) => ({ value: x.value, text: x.label, detail: x.detail, disabled: x.disabled })),
        value: f.value,
        onChange: (v) => value = v
      });
      list2.el.classList.add("hel-modal-choices");
      for (const r of list2.el.querySelectorAll(".hel-choice")) r.classList.add("hel-modal-choice");
      read[f.id] = () => value;
    }
  }
  return {
    values() {
      const out = {};
      for (const [id, get] of Object.entries(read)) out[id] = get();
      return out;
    },
    first
  };
}

// packages/ui/src/callout.ts
var CALLOUT_TYPE = { info: "info", accent: "note", warning: "warning", danger: "danger", success: "success" };
function callout(parent, o) {
  const el2 = make(parent, "div", ["hel-callout", "callout"]);
  if (o.solid) el2.classList.add("is-solid");
  if (o.live) el2.setAttribute("aria-live", "polite");
  const text = make(el2, "div", ["hel-callout-text"]);
  if (typeof o.text === "string") text.textContent = o.text;
  else text.appendChild(o.text);
  let actionEl = null;
  const setAction = (a) => {
    actionEl?.remove();
    actionEl = null;
    if (!a) return;
    actionEl = button(el2, a).el;
    actionEl.classList.add("hel-callout-action");
  };
  if (o.action) setAction(o.action);
  let tone = o.tone ?? "info";
  const setTone = (t) => {
    el2.classList.remove(`is-${tone}`);
    tone = t;
    el2.classList.add(`is-${t}`);
    el2.dataset.callout = CALLOUT_TYPE[t];
  };
  setTone(tone);
  return {
    el: el2,
    setText(t) {
      text.textContent = t;
    },
    setTone,
    setAction,
    hide() {
      el2.hidden = true;
    },
    show() {
      el2.hidden = false;
    }
  };
}

// packages/ui/src/hero.ts
function hero(parent, o) {
  const el2 = make(parent, "section", ["hel-hero"]);
  const title = make(el2, "h1", ["hel-hero-title"], o.title);
  let lead = null;
  const setLead = (t) => {
    if (!t) {
      lead?.remove();
      lead = null;
      return;
    }
    lead ??= make(el2, "p", ["hel-hero-lead"]);
    el2.insertBefore(lead, title.nextSibling);
    lead.textContent = t;
  };
  setLead(o.lead ?? "");
  const actions2 = make(el2, "div", ["hel-hero-actions"]);
  const buttons = (o.actions ?? []).map((a) => button(actions2, a));
  return { el: el2, actions: actions2, buttons, setTitle: (t) => {
    title.textContent = t;
  }, setLead };
}

// packages/ui/src/popover.ts
var popoverCounter = 0;
var MARGIN = 8;
var GAP = 6;
var MIN_HEIGHT = 160;
var LAYERS = ".menu, .suggestion-container, .notice-container";
var FOCUSABLE = 'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [contenteditable]:not([contenteditable=false]), [tabindex]:not([tabindex="-1"])';
var openIn = /* @__PURE__ */ new WeakMap();
function popover(at, o = {}) {
  const anchor = at && "nodeType" in at ? at : null;
  const doc = o.document ?? anchor?.ownerDocument ?? o.returnFocus?.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  openIn.get(doc)?.();
  const previous = doc.activeElement;
  const modals = doc.querySelectorAll(".modal-container");
  const host = anchor?.closest(".modal-container") ?? previous?.closest(".modal-container") ?? modals[modals.length - 1] ?? doc.body;
  const el2 = make(host, "div", ["hel-popover"]);
  el2.setAttribute("role", "dialog");
  el2.tabIndex = -1;
  if (o.width !== void 0) el2.style.setProperty("--hel-popover-width", `${o.width}px`);
  const head = make(el2, "div", ["hel-popover-head"]);
  if (o.icon) renderIcon(make(head, "span", ["hel-popover-icon"]), o.icon);
  let titleEl = null;
  if (o.title !== void 0) {
    titleEl = make(head, "div", ["hel-popover-title"], o.title);
    titleEl.id = `hel-popover-${++popoverCounter}-title`;
    el2.setAttribute("aria-labelledby", titleEl.id);
  } else if (o.label !== void 0) el2.setAttribute("aria-label", o.label);
  const body = make(el2, "div", ["hel-popover-body"]);
  if (o.quote !== void 0) make(body, "blockquote", ["hel-popover-quote"], o.quote);
  const footer = make(el2, "div", ["hel-popover-footer"]);
  let open = true;
  let rect = anchorRect(at);
  const update = () => {
    if (!open) return;
    if (anchor?.isConnected) rect = anchorRect(anchor);
    place(el2, rect, o.side ?? "bottom", win);
  };
  const close = (reason = "close") => {
    if (!open) return;
    open = false;
    openIn.delete(doc);
    doc.removeEventListener("mousedown", onMouseDown, true);
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("scroll", onScroll, true);
    win.removeEventListener("resize", update);
    resized?.disconnect();
    removed.disconnect();
    const had = el2.contains(doc.activeElement) || lost(doc);
    el2.remove();
    const target = o.returnFocus ?? previous;
    const back = () => {
      if (target?.isConnected && target !== doc.body) target.focus({ preventScroll: true });
    };
    if (had && reason !== "outside") back();
    else if (had) win.setTimeout(() => lost(doc) && back(), 0);
    o.onClose?.(reason);
  };
  const onMouseDown = (e) => {
    const t = e.target;
    if (el2.contains(t) || anchor?.contains(t) || t.closest?.(LAYERS)) return;
    close("outside");
  };
  const onKey = (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    close("escape");
  };
  const onScroll = (e) => {
    if (!el2.contains(e.target)) update();
  };
  el2.addEventListener("keydown", onKey);
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("mousedown", onMouseDown, true);
  doc.addEventListener("scroll", onScroll, true);
  win.addEventListener("resize", update);
  const resized = typeof win.ResizeObserver === "function" ? new win.ResizeObserver(() => update()) : null;
  resized?.observe(el2);
  const removed = new win.MutationObserver(() => {
    if (!el2.isConnected) close();
  });
  removed.observe(doc.body, { childList: true, subtree: true });
  openIn.set(doc, close);
  update();
  queueMicrotask(() => {
    if (!open) return;
    update();
    if (o.focus !== false && !el2.contains(doc.activeElement)) (el2.querySelector(FOCUSABLE) ?? el2).focus({ preventScroll: true });
  });
  return { el: el2, head, body, footer, titleEl, update, close: () => close() };
}
function lost(doc) {
  const a = doc.activeElement;
  return !a || a === doc.body || !a.isConnected;
}
function anchorRect(at) {
  if (!at) return null;
  if ("nodeType" in at) return at.getBoundingClientRect();
  if ("left" in at) return at;
  return { left: at.x, right: at.x, top: at.y, bottom: at.y };
}
function place(el2, a, side, win) {
  const vw = win.innerWidth;
  const vh = win.innerHeight;
  const scrolled = el2.querySelector(":scope > .hel-popover-body");
  const scrollTop = scrolled?.scrollTop ?? 0;
  el2.style.maxHeight = "";
  const { width, height } = el2.getBoundingClientRect();
  const within = (v, size, extent) => Math.max(MARGIN, Math.min(v, extent - size - MARGIN));
  let left;
  let top;
  let used = side;
  if (!a) {
    left = (vw - width) / 2;
    top = within(vh * 0.3, height, vh);
    used = "bottom";
  } else {
    left = a.left;
    if (left + width > vw - MARGIN && a.right - width >= MARGIN && a.right <= vw - MARGIN) left = a.right - width;
    const room = { bottom: vh - a.bottom - GAP - MARGIN, top: a.top - GAP - MARGIN };
    const other = side === "bottom" ? "top" : "bottom";
    if (height > room[side] && (height <= room[other] || room[other] > room[side])) used = other;
    let h2 = height;
    if (h2 > room[used]) {
      h2 = Math.min(h2, Math.max(room[used], MIN_HEIGHT), vh - 2 * MARGIN);
      el2.style.maxHeight = `${h2}px`;
    }
    top = within(used === "bottom" ? a.bottom + GAP : a.top - GAP - h2, h2, vh);
  }
  el2.style.left = `${within(left, width, vw)}px`;
  el2.style.top = `${top}px`;
  el2.dataset.side = used;
  if (scrolled) scrolled.scrollTop = scrollTop;
}

// packages/ui/src/toc.ts
var lists = 0;
var level = (item) => Math.max(1, Math.min(6, Math.floor(item.level ?? 1)));
function toc(parent, o) {
  const title = o.title ?? "Contents";
  const el2 = make(parent, "nav", ["hel-toc"]);
  el2.setAttribute("aria-label", title);
  const ticks = make(el2, "div", ["hel-toc-ticks"]);
  ticks.setAttribute("aria-hidden", "true");
  const panel = make(el2, "div", ["hel-toc-panel"]);
  const head = make(panel, "div", ["hel-toc-head"]);
  const list2 = make(panel, "ol", ["hel-toc-list"]);
  list2.id = `hel-toc-${++lists}`;
  let items = o.items;
  let active = o.active ?? null;
  let variant = o.variant ?? "panel";
  let collapsed = o.collapsed ?? false;
  const drawHead = () => {
    head.replaceChildren();
    if (variant === "panel") {
      const toggle2 = make(head, "button", ["hel-toc-toggle"]);
      toggle2.setAttribute("type", "button");
      toggle2.setAttribute("aria-controls", list2.id);
      toggle2.setAttribute("aria-expanded", String(!collapsed));
      renderIcon(make(toggle2, "span", ["hel-toc-chevron"]), "chevron-down");
      make(toggle2, "span", ["hel-toc-title"], title);
      toggle2.addEventListener("click", () => {
        if (o.onCollapse) o.onCollapse(!collapsed);
        else setCollapsed(!collapsed);
      });
      if (o.onHide) button(head, { variant: "icon", icon: "panel-left-close", label: `Hide ${title.toLowerCase()}`, onClick: () => o.onHide?.() });
    } else {
      make(head, "span", ["hel-toc-title"], title);
      if (o.onShow) button(head, { variant: "icon", icon: "panel-left-open", label: `Show ${title.toLowerCase()}`, onClick: () => o.onShow?.() });
    }
  };
  const drawItems = () => {
    list2.replaceChildren();
    ticks.replaceChildren();
    if (!items.length) make(list2, "li", ["hel-toc-empty"], o.empty ?? "No entries");
    for (const item of items) {
      const depth = String(level(item) - 1);
      const row = make(make(list2, "li", []), "button", ["hel-toc-item"]);
      make(row, "span", ["hel-toc-text"], item.text);
      row.setAttribute("type", "button");
      row.dataset.id = item.id;
      row.style.setProperty("--hel-toc-depth", depth);
      row.addEventListener("click", () => o.onSelect?.(item.id));
      const tick = make(ticks, "span", ["hel-toc-tick"]);
      tick.dataset.id = item.id;
      tick.style.setProperty("--hel-toc-depth", depth);
    }
    mark(true);
  };
  const mark = (reveal) => {
    for (const node of el2.querySelectorAll(".hel-toc-item, .hel-toc-tick")) {
      const on = node.dataset.id === active;
      node.classList.toggle("is-active", on);
      if (!node.classList.contains("hel-toc-item")) continue;
      if (on) node.setAttribute("aria-current", "location");
      else node.removeAttribute("aria-current");
      if (on && reveal && list2.scrollHeight > list2.clientHeight) {
        const r = node.getBoundingClientRect();
        const box = list2.getBoundingClientRect();
        if (r.top < box.top) list2.scrollTop -= box.top - r.top;
        else if (r.bottom > box.bottom) list2.scrollTop += r.bottom - box.bottom;
      }
    }
  };
  const setCollapsed = (next) => {
    collapsed = next;
    el2.classList.toggle("is-collapsed", collapsed && variant === "panel");
    list2.hidden = collapsed && variant === "panel";
    head.querySelector(".hel-toc-toggle")?.setAttribute("aria-expanded", String(!collapsed));
  };
  let drawn = null;
  const setVariant = (next) => {
    variant = next;
    el2.classList.toggle("is-panel", variant === "panel");
    el2.classList.toggle("is-ticks", variant === "ticks");
    if (drawn !== variant) {
      const focused = head.contains(el2.ownerDocument.activeElement);
      drawHead();
      drawn = variant;
      if (focused) head.querySelector("button")?.focus();
    }
    setCollapsed(collapsed);
  };
  setVariant(variant);
  drawItems();
  return {
    el: el2,
    setItems: (next) => {
      items = next;
      drawItems();
    },
    setActive: (id) => {
      active = id;
      mark(true);
    },
    setVariant,
    setCollapsed
  };
}

// packages/ui/src/card.ts
var PULSE_MS = 2400;
function card(parent, o = {}) {
  const el2 = make(parent, "div", ["hel-card"]);
  if (o.compact) el2.classList.add("is-compact");
  if (o.attention) el2.classList.add("is-attention");
  if (o.sticky) el2.classList.add("is-sticky");
  if (o.prose) el2.classList.add("is-prose");
  const head = make(el2, "div", ["hel-card-head"]);
  if (o.icon) renderIcon(make(head, "span", ["hel-card-icon"]), o.icon);
  const titleEl = o.title !== void 0 ? make(head, "div", ["hel-card-title"], o.title) : null;
  const body = make(el2, "div", ["hel-card-body"]);
  const footer = make(el2, "div", ["hel-card-footer"]);
  let tone = "default";
  const setTone = (t) => {
    el2.classList.remove(`is-${tone}`);
    tone = t;
    if (t !== "default") el2.classList.add(`is-${t}`);
  };
  setTone(o.tone ?? "default");
  const setBusy = (b) => {
    el2.classList.toggle("is-busy", b);
    if (b) el2.setAttribute("aria-busy", "true");
    else el2.removeAttribute("aria-busy");
  };
  let pulseTimer;
  const pulse = () => {
    clearTimeout(pulseTimer);
    el2.classList.add("is-pulse");
    pulseTimer = setTimeout(() => el2.classList.remove("is-pulse"), PULSE_MS);
  };
  return { el: el2, head, body, footer, titleEl, setTone, setBusy, pulse };
}

// packages/ui/src/disclosure.ts
var CONTROL = 'a, button, input, select, textarea, label, [role="button"]';
var bodies = 0;
function disclosure(parent, o) {
  const c2 = card(parent, o);
  const { el: el2, head, body, footer } = c2;
  const titleEl = c2.titleEl;
  el2.classList.add("hel-disclosure");
  const lead = make(head, "div", ["hel-disclosure-lead"]);
  const heading = make(head, "div", ["hel-disclosure-heading"]);
  heading.appendChild(titleEl);
  const summaryEl = make(heading, "div", ["hel-disclosure-summary"], o.summary ?? "");
  const peek = make(el2, "div", ["hel-disclosure-peek"]);
  el2.insertBefore(peek, body);
  body.id = `hel-disclosure-${++bodies}`;
  head.setAttribute("role", "button");
  head.setAttribute("aria-controls", body.id);
  head.tabIndex = 0;
  const setOpen2 = (open) => {
    el2.classList.toggle("is-open", open);
    head.setAttribute("aria-expanded", String(open));
    body.hidden = !open;
    footer.hidden = !open;
  };
  setOpen2(o.open ?? false);
  const ask2 = () => {
    const next = !el2.classList.contains("is-open");
    if (o.onToggle) o.onToggle(next);
    else setOpen2(next);
  };
  head.addEventListener("click", (e) => {
    const control = e.target.closest(CONTROL);
    if (control && control !== head && head.contains(control)) return;
    ask2();
  });
  head.addEventListener("keydown", (e) => {
    if (e.target !== head || e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    ask2();
  });
  return { ...c2, titleEl, lead, summaryEl, peek, setOpen: setOpen2, setSummary: (text) => {
    summaryEl.textContent = text;
  } };
}

// packages/ui/src/list-row.ts
var ROW_CHIPS = 3;
function listRow(parent, o) {
  const tree = o.obsidianClass === "tree-item";
  const obsidian = o.obsidianClass !== void 0;
  const host = o.obsidianClass === "nav-file-title" ? make(parent, "div", ["nav-file"]) : parent;
  const row = make(host, "div", ["hel-list-row"]);
  if (tree) row.classList.add("tree-item-self", "is-clickable");
  if (obsidian) row.classList.add("nav-file-title");
  if (o.active) row.classList.add("is-active");
  row.title = o.title;
  if (o.icon) {
    const icon = make(row, "span", ["hel-list-row-icon"]);
    if (o.iconTone && o.iconTone !== "default") icon.classList.add(`is-${o.iconTone}`);
    if (o.spin) icon.classList.add("is-spinning");
    if (o.iconLabel) {
      icon.setAttribute("role", "img");
      icon.setAttribute("aria-label", o.iconLabel);
    }
    renderIcon(icon, o.icon);
  }
  if (o.dot) statusDot(row, o.dot.tone, o.dot.label, { pulse: o.dot.pulse });
  const title = make(row, "div", ["hel-list-row-title"], o.title);
  if (tree) title.classList.add("tree-item-inner");
  if (obsidian) title.classList.add("nav-file-title-content");
  if (o.tag !== void 0) {
    const tag = make(row, "span", ["hel-list-row-tag"], o.tag);
    if (obsidian) tag.classList.add("nav-file-tag");
  }
  if (o.status) {
    const status = badge(row, o.status.text, o.status.tone);
    status.classList.add("hel-list-row-status");
    status.title = o.status.title ?? o.status.text;
  }
  if (o.badge) {
    const { count, ...badge2 } = o.badge;
    countBadge(row, count, badge2);
  }
  if (o.meta !== void 0) make(row, "div", ["hel-list-row-meta"], o.meta);
  if (o.chevron) {
    const chevron = make(row, "span", ["hel-list-row-chevron"]);
    chevron.setAttribute("aria-hidden", "true");
    renderIcon(chevron, "chevron-right");
  }
  const chips = (o.chips ?? []).map((c2) => typeof c2 === "string" ? { text: c2 } : c2);
  if (o.dot && (o.sub || chips.length)) row.classList.add("has-dot");
  if (o.sub) {
    row.classList.add("has-sub");
    make(row, "div", ["hel-list-row-sub"], o.sub);
  }
  if (chips.length) {
    row.classList.add("has-chips");
    const line = make(row, "div", ["hel-list-row-chips"]);
    const shown = chips.length > ROW_CHIPS + 1 ? chips.slice(0, ROW_CHIPS) : chips;
    for (const c2 of shown) chip(line, c2.text, { tone: c2.tone, title: c2.title ?? c2.text });
    const rest = chips.slice(shown.length);
    if (rest.length) {
      chip(line, `+${rest.length}`, { title: rest.map((c2) => c2.text).join(", ") }).classList.add("hel-list-row-chips-more");
    }
  }
  if (o.actions?.length) {
    const box = make(row, "div", ["hel-list-row-actions"]);
    for (const a of o.actions) {
      const b = button(box, { variant: "icon", icon: a.icon, label: a.label, onClick: (e) => (e.stopPropagation(), a.onClick()) });
      b.el.classList.add("hel-list-row-action");
      if (a.id) b.el.dataset.action = a.id;
    }
  }
  const { onClick, menu: menu2 } = o;
  if (onClick) {
    row.tabIndex = 0;
    row.setAttribute("role", obsidian ? "treeitem" : "button");
    row.addEventListener("click", onClick);
    row.addEventListener("keydown", (e) => {
      if (e.target !== row || e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      row.click();
    });
  }
  if (menu2) {
    row.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openMenu(menu2(), e);
    });
  }
  return row;
}
var groupCounter = 0;
function listGroup(parent, o) {
  const el2 = make(parent, "div", ["hel-list-group"]);
  const header = make(el2, "div", ["hel-list-group-header"]);
  header.setAttribute("role", "button");
  header.tabIndex = 0;
  const chevron = make(header, "span", ["hel-list-group-chevron", "collapse-icon"]);
  renderIcon(chevron, "chevron-down");
  make(header, "span", ["hel-list-group-title"], o.title);
  if (o.count !== void 0) make(header, "span", ["hel-list-group-count"], String(o.count));
  const body = make(el2, "div", ["hel-list-group-body"]);
  body.id = `hel-list-group-${++groupCounter}-body`;
  header.setAttribute("aria-controls", body.id);
  let collapsed = o.collapsed ?? false;
  const paint = () => {
    el2.classList.toggle("is-collapsed", collapsed);
    chevron.classList.toggle("is-collapsed", collapsed);
    header.setAttribute("aria-expanded", String(!collapsed));
    body.hidden = collapsed;
  };
  const toggle2 = () => {
    collapsed = !collapsed;
    paint();
    o.onToggle?.(collapsed);
  };
  header.addEventListener("click", toggle2);
  header.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    toggle2();
  });
  paint();
  return { el: el2, body };
}

// packages/ui/src/composer.ts
var composerCounter = 0;
function composer(parent, o) {
  const el2 = make(parent, "div", ["hel-composer"]);
  const card2 = o.layout === "card";
  if (card2) el2.classList.add("is-card");
  let input2;
  if (o.createInput) {
    input2 = o.createInput(el2);
    hostInput(el2, input2, o.rows ?? 3);
  } else {
    const ta = make(el2, "textarea", ["hel-composer-input"]);
    ta.rows = o.rows ?? 3;
    ta.style.setProperty("--hel-composer-rows", String(o.rows ?? 3));
    if (o.placeholder !== void 0) ta.placeholder = o.placeholder;
    input2 = ta;
  }
  const chips = make(el2, "div", ["hel-composer-attachments"]);
  chips.hidden = true;
  el2.insertBefore(chips, el2.firstChild);
  const field2 = parent.classList.contains("hel-field-control");
  if (!field2) input2.setAttribute("aria-label", o.placeholder ?? "Message");
  joinField(parent, input2);
  const footer = card2 ? make(el2, "div", ["hel-composer-footer"]) : null;
  let busy = false;
  const attached = [];
  const addAttachment = (a) => {
    const chip2 = make(chips, "span", ["hel-composer-attachment"]);
    const icon = make(chip2, "span", ["hel-composer-attachment-icon"]);
    renderIcon(icon, a.icon ?? "paperclip");
    icon.setAttribute("aria-hidden", "true");
    make(chip2, "span", ["hel-composer-attachment-name"], a.name).title = a.name;
    const x = button(chip2, { variant: "icon", icon: "x", label: `Remove ${a.name}` });
    x.el.classList.add("hel-composer-attachment-remove");
    attached.push(a);
    chips.hidden = false;
    const remove = () => {
      const i = attached.indexOf(a);
      if (i < 0) return;
      attached.splice(i, 1);
      chip2.remove();
      chips.hidden = attached.length === 0;
    };
    x.el.addEventListener("click", () => {
      remove();
      input2.focus();
    });
    return remove;
  };
  if (o.onAttach) {
    el2.classList.add("has-attach");
    const attach = button(el2, { variant: "icon", icon: "paperclip", label: o.attachLabel ?? "Attach" });
    attach.el.classList.add("hel-composer-attach");
    el2.insertBefore(attach.el, footer ?? chips.nextSibling);
    attach.el.addEventListener("click", () => {
      if (busy) return;
      void Promise.resolve().then(o.onAttach).then((list2) => {
        for (const a of list2 ?? []) addAttachment(a);
      }).catch((err) => console.error(err));
    });
  }
  const label = o.submitLabel ?? "Send";
  const send = button(footer ?? el2, o.submitIcon ? { variant: "icon", icon: o.submitIcon, label } : { text: label, variant: "primary" });
  send.el.classList.add("hel-composer-send");
  if (footer) measureFooter(el2, footer);
  if (o.hint !== void 0) {
    const hint = make(el2, "div", ["hel-composer-hint"], o.hint);
    hint.id = `hel-composer-${++composerCounter}-hint`;
    const describedby = [input2.getAttribute("aria-describedby"), hint.id].filter(Boolean).join(" ");
    input2.setAttribute("aria-describedby", describedby);
  }
  const setBusy = (b) => {
    busy = b;
    el2.classList.toggle("is-busy", b);
    input2.readOnly = b;
    send.setBusy(b);
  };
  const clear2 = () => {
    input2.value = "";
    for (const chip2 of chips.querySelectorAll(".hel-composer-attachment")) chip2.remove();
    attached.length = 0;
    chips.hidden = true;
  };
  const submit = () => {
    const text = input2.value;
    if (busy || !text.trim() && !o.allowEmpty && !attached.length) return;
    let result;
    try {
      result = attached.length ? o.onSubmit(text, [...attached]) : o.onSubmit(text);
    } catch (err) {
      console.error(err);
      return;
    }
    if (result && typeof result.then === "function") {
      setBusy(true);
      result.then(
        (r) => {
          setBusy(false);
          if (r !== false) clear2();
        },
        (err) => {
          setBusy(false);
          console.error(err);
        }
      );
    } else if (result !== false) {
      clear2();
    }
  };
  if (o.slashCommands) slashMenu(el2, input2, o.slashCommands);
  let composing = false;
  input2.addEventListener("compositionstart", () => composing = true);
  input2.addEventListener("compositionend", () => composing = false);
  input2.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing || composing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (o.submitOn === "mod-enter" ? !mod : e.shiftKey) return;
    e.preventDefault();
    submit();
  });
  send.el.addEventListener("click", submit);
  return { el: el2, input: input2, setBusy, focus: () => input2.focus(), clear: clear2, addAttachment, attachments: () => [...attached], footer };
}
function measureFooter(el2, footer) {
  const measure = () => {
    const w = footer.offsetWidth;
    if (w) el2.style.setProperty("--hel-composer-footer-width", `${w}px`);
  };
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(measure).observe(footer, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(measure).observe(footer);
}
function hostInput(el2, input2, rows) {
  let box = input2;
  while (box.parentElement && box.parentElement !== el2) box = box.parentElement;
  box.classList.add("hel-composer-host");
  box.style.setProperty("--hel-composer-rows", String(rows));
  box.addEventListener("mousedown", (e) => {
    if (e.target !== box || box === input2 || e.offsetX >= box.clientWidth || e.offsetY >= box.clientHeight) return;
    e.preventDefault();
    input2.focus();
  });
}
function slashMenu(el2, input2, load) {
  const id = `hel-composer-${++composerCounter}-menu`;
  const menu2 = make(el2, "div", ["hel-composer-menu"]);
  menu2.id = id;
  menu2.setAttribute("role", "listbox");
  menu2.setAttribute("aria-label", "Commands");
  menu2.hidden = true;
  input2.setAttribute("aria-autocomplete", "list");
  input2.setAttribute("aria-controls", id);
  input2.setAttribute("aria-expanded", "false");
  let all = null;
  let loading = null;
  let failed = false;
  let slow = 0;
  let shown = [];
  let active = 0;
  const query = () => {
    const before = input2.value.slice(0, input2.selectionStart ?? input2.value.length);
    const m = /^\/(\S*)$/.exec(before);
    return m ? m[1].toLowerCase() : null;
  };
  const close = () => {
    window.clearTimeout(slow);
    slow = 0;
    shown = [];
    menu2.hidden = true;
    menu2.textContent = "";
    input2.setAttribute("aria-expanded", "false");
    input2.removeAttribute("aria-activedescendant");
  };
  const highlight = (i) => {
    active = (i + shown.length) % shown.length;
    menu2.querySelectorAll(".hel-composer-menu-item").forEach((item, k) => {
      item.classList.toggle("is-selected", k === active);
      item.setAttribute("aria-selected", String(k === active));
      if (k === active) {
        input2.setAttribute("aria-activedescendant", item.id);
        if (item.offsetTop < menu2.scrollTop) menu2.scrollTop = item.offsetTop;
        else if (item.offsetTop + item.offsetHeight > menu2.scrollTop + menu2.clientHeight) menu2.scrollTop = item.offsetTop + item.offsetHeight - menu2.clientHeight;
      }
    });
  };
  const place2 = () => {
    const r = input2.getBoundingClientRect();
    const vh = input2.ownerDocument.defaultView?.innerHeight ?? 0;
    const above = r.top >= vh - r.bottom;
    const room = Math.max(80, (above ? r.top : vh - r.bottom) - 12);
    Object.assign(menu2.style, {
      left: `${r.left}px`,
      width: `${r.width}px`,
      maxHeight: `${Math.min(240, room)}px`,
      top: above ? "" : `${r.bottom + 4}px`,
      bottom: above ? `${vh - r.top + 4}px` : ""
    });
  };
  const pick = (c2) => {
    const rest = input2.value.replace(/^\/\S*/, "").replace(/^ /, "");
    input2.value = `/${c2.name} ${rest}`;
    const caret = c2.name.length + 2;
    input2.setSelectionRange(caret, caret);
    close();
    input2.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const status = (draw2) => {
    shown = [];
    menu2.textContent = "";
    draw2().addEventListener("mousedown", (e) => e.preventDefault());
    menu2.hidden = false;
    place2();
    input2.setAttribute("aria-expanded", "true");
    input2.removeAttribute("aria-activedescendant");
  };
  const update = (settled = false) => {
    const q = query();
    if (q === null) return close();
    if (!all) {
      if (settled) return failed ? status(() => errorState(menu2, "Could not load commands.", () => update(), { variant: "inline" })) : close();
      failed = false;
      loading ??= Promise.resolve().then(load).then(
        (list2) => void (all = list2?.length ? list2 : null),
        (err) => {
          console.error(err);
          failed = true;
        }
      ).then(() => {
        loading = null;
        window.clearTimeout(slow);
        slow = 0;
        if (input2.ownerDocument.activeElement === input2) update(true);
      });
      if (!slow && !menu2.querySelector(".hel-loading")) slow = window.setTimeout(() => status(() => loadingState(menu2, "Loading commands\u2026", { delayMs: 0 })), 200);
      return;
    }
    const rank = (c2) => {
      const n = c2.name.toLowerCase();
      if (n.startsWith(q) || n.split(":").pop().startsWith(q)) return 0;
      if (n.includes(q)) return 1;
      return (c2.description ?? "").toLowerCase().includes(q) ? 2 : -1;
    };
    const next = all.map((c2) => [rank(c2), c2]).filter(([r]) => r >= 0).sort((a, b) => a[0] - b[0]).map(([, c2]) => c2);
    if (!next.length) return close();
    shown = next;
    menu2.textContent = "";
    shown.forEach((c2, k) => {
      const item = make(menu2, "div", ["hel-composer-menu-item"]);
      item.id = `${id}-${k}`;
      item.setAttribute("role", "option");
      make(item, "span", ["hel-composer-menu-name"], `/${c2.name}`);
      if (c2.description) make(item, "span", ["hel-composer-menu-desc"], c2.description);
      item.title = c2.description ?? "";
      item.addEventListener("mousedown", (e) => {
        e.preventDefault();
        pick(c2);
      });
    });
    menu2.hidden = false;
    place2();
    input2.setAttribute("aria-expanded", "true");
    highlight(0);
  };
  input2.addEventListener("input", () => update());
  input2.addEventListener("click", () => update());
  input2.addEventListener("blur", close);
  input2.addEventListener("keydown", (e) => {
    if (menu2.hidden || e.isComposing) return;
    const stop = () => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (!shown.length) {
      if (e.key === "Escape") stop(), close();
      else if (e.key === "Enter" || e.key === "Tab") stop();
      return;
    }
    if (e.key === "ArrowDown") stop(), highlight(active + 1);
    else if (e.key === "ArrowUp") stop(), highlight(active - 1);
    else if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey || e.key === "Tab") stop(), pick(shown[active]);
    else if (e.key === "Escape") stop(), close();
  });
}

// packages/ui/src/board.ts
var CONTROLS = "button, a, input, select, textarea, label";
function drawTitle(head, text, onClick) {
  const title = make(head, onClick ? "button" : "span", ["hel-board-lane-title"], text);
  if (!onClick) return;
  title.type = "button";
  title.addEventListener("click", () => onClick());
}
function drawCheck(row, check) {
  const box = make(make(row, "label", ["hel-check", "hel-board-card-check"]), "input", []);
  box.type = "checkbox";
  box.checked = check.checked;
  box.setAttribute("aria-label", check.label);
  box.addEventListener("change", () => check.onToggle(box.checked));
}
var contentIds = 0;
function wireOpen(card2, content, open, name) {
  card2.classList.add("is-clickable");
  const button2 = make(card2, "button", ["hel-board-card-open"]);
  card2.prepend(button2);
  button2.type = "button";
  if (name) button2.setAttribute("aria-label", name);
  else {
    content.id = `hel-board-card-${++contentIds}-content`;
    button2.setAttribute("aria-labelledby", content.id);
  }
  card2.addEventListener("click", (e) => {
    const control = e.target.closest(CONTROLS);
    if (control === button2 || !control || !card2.contains(control)) open();
  });
}
function board(parent, o = {}) {
  const el2 = make(parent, "div", ["hel-board"]);
  el2.setAttribute("role", "group");
  if (o.label) el2.setAttribute("aria-label", o.label);
  let dragged = null;
  const unmark = () => el2.querySelectorAll(".hel-board-list.is-drop-target").forEach((l2) => l2.classList.remove("is-drop-target"));
  const finish = () => {
    if (!dragged) return;
    dragged.el.classList.remove("is-dragging");
    dragged = null;
    unmark();
    o.onDragEnd?.();
  };
  const wireDrag = (c2, id) => {
    c2.setAttribute("draggable", "true");
    c2.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData("text/plain", id);
      c2.classList.add("is-dragging");
      dragged = { id, el: c2 };
      o.onDragStart?.(id);
    });
    c2.addEventListener("dragend", finish);
  };
  const wireDrop = ({ el: laneEl, head, list: list2, footer }, lane2) => {
    laneEl.addEventListener("dragover", (e) => {
      if (!dragged) return;
      e.preventDefault();
      list2.classList.add("is-drop-target");
    });
    laneEl.addEventListener("dragleave", (e) => {
      if (!laneEl.contains(e.relatedTarget)) list2.classList.remove("is-drop-target");
    });
    laneEl.addEventListener("drop", (e) => {
      if (!dragged) return;
      e.preventDefault();
      const { id, el: moving } = dragged;
      const others = Array.from(list2.querySelectorAll(":scope > .hel-board-card")).filter((c2) => c2 !== moving);
      let index = others.findIndex((c2) => {
        const r = c2.getBoundingClientRect();
        return e.clientY < r.top + r.height / 2;
      });
      if (index < 0) index = others.length;
      if (head.contains(e.target)) index = 0;
      else if (footer.contains(e.target)) index = others.length;
      finish();
      o.onDrop(id, lane2, index);
    });
  };
  const lane = (l2) => {
    const laneEl = make(el2, "div", ["hel-board-lane"]);
    laneEl.dataset.lane = l2.id;
    laneEl.setAttribute("role", "group");
    laneEl.setAttribute("aria-label", l2.label);
    const head = make(laneEl, "div", ["hel-board-lane-head"]);
    if (l2.title !== void 0) drawTitle(head, l2.title, l2.onTitleClick);
    const list2 = make(laneEl, "div", ["hel-board-list"]);
    const footer = make(laneEl, "div", ["hel-board-lane-footer"]);
    if (o.onDrop) wireDrop({ el: laneEl, head, list: list2, footer }, l2.id);
    const addCard = (c2) => {
      const handle = card(list2, { compact: true, ...c2.title !== void 0 ? { title: c2.title } : {}, ...c2.tone ? { tone: c2.tone } : {} });
      const root = handle.el;
      root.classList.add("hel-board-card");
      root.dataset.id = c2.id;
      if (o.onDrop && c2.draggable !== false) wireDrag(root, c2.id);
      const row = make(handle.body, "div", ["hel-board-card-row"]);
      if (c2.check) drawCheck(row, c2.check);
      const content = make(row, "div", ["hel-board-card-content", "markdown-rendered"]);
      if (c2.onOpen) wireOpen(root, content, c2.onOpen, c2.label ?? c2.title);
      const actions2 = make(row, "div", ["hel-board-card-actions"]);
      return { ...handle, content, actions: actions2, meta: make(handle.body, "div", ["hel-board-card-meta"]) };
    };
    return { el: laneEl, head, list: list2, footer, card: addCard };
  };
  return { el: el2, lane };
}

// packages/ui/src/meter.ts
function drawBar(parent, tag, o) {
  if (o.value === void 0 || !Number.isFinite(o.value)) return;
  const pct = Math.min(100, Math.max(0, o.value));
  const bar = make(parent, tag, ["hel-meter-bar"]);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", o.label);
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  if (o.text) bar.setAttribute("aria-valuetext", o.text);
  make(bar, tag, ["hel-meter-fill"]).style.width = `${pct}%`;
}
function meter(parent, o) {
  const layout = o.layout ?? "inline";
  const tag = layout === "inline" ? "span" : "div";
  const el2 = make(parent, tag, ["hel-meter", `is-${o.tone ?? "default"}`, ...layout === "inline" ? [] : [`is-${layout}`]]);
  if (o.title) el2.title = o.title;
  if (o.layout === "bar") {
    drawBar(el2, tag, o);
    if (o.showText) {
      el2.classList.add("has-text");
      make(el2, "span", ["hel-meter-text"], o.text ?? "\u2013");
    }
    return el2;
  }
  const head = layout === "stacked" ? make(el2, tag, ["hel-meter-head"]) : el2;
  make(head, "span", ["hel-meter-label"], o.label);
  if (layout === "inline") drawBar(el2, tag, o);
  make(head, "span", ["hel-meter-text"], o.text);
  if (layout === "stacked") drawBar(el2, tag, o);
  if (o.sub) make(el2, tag, ["hel-meter-sub"], o.sub);
  return el2;
}

// packages/ui/src/bar-chart.ts
function barChart(parent, o) {
  const el2 = make(parent, "div", ["hel-bar-chart"]);
  const plot = make(el2, "div", ["hel-bar-chart-plot"]);
  plot.setAttribute("role", o.onSelect ? "group" : "img");
  plot.setAttribute("aria-label", o.label);
  const values = o.buckets.map((b) => Number.isFinite(b.value) && b.value > 0 ? b.value : 0);
  const top = values.reduce((a, v) => Math.max(a, v), 0);
  o.buckets.forEach((b, i) => {
    const select = o.onSelect && values[i] && !b.muted ? o.onSelect : void 0;
    const col = make(plot, select ? "button" : "div", ["hel-bar-chart-col"]);
    col.dataset.key = b.key;
    if (b.title) col.title = b.title;
    if (b.muted) col.classList.add("is-muted");
    if (select) {
      col.type = "button";
      col.classList.add("is-clickable");
      col.setAttribute("aria-label", b.title ?? `${b.label ?? b.key}: ${b.value}`);
      col.addEventListener("click", () => select(b));
    }
    if (values[i] && !b.muted) make(col, "div", ["hel-bar-chart-bar"]).style.height = `${values[i] / top * 100}%`;
  });
  const name = (b) => b.label ?? b.key;
  if (o.buckets.length) {
    const axis = make(el2, "div", ["hel-bar-chart-axis"]);
    if (o.labels === "all") {
      axis.classList.add("is-all");
      for (const b of o.buckets) make(axis, "span", [], name(b));
    } else {
      make(axis, "span", [], name(o.buckets[0]));
      if (o.buckets.length > 1) make(axis, "span", [], name(o.buckets[o.buckets.length - 1]));
    }
  }
  return el2;
}

// packages/ui/src/avatar.ts
var INITIAL = /[\p{L}\p{N}\p{Emoji_Presentation}]|\uFE0F/u;
var characters = (s) => Array.from(new Intl.Segmenter().segment(s), (c2) => c2.segment);
function initials(name) {
  if (/^\+\d+$/.test(name)) return name;
  const words = name.split(/\s+/).filter((w) => INITIAL.test(w));
  const first = (w) => characters(w).find((c2) => INITIAL.test(c2)) ?? "";
  if (words.length > 1) return first(words[0]) + first(words[words.length - 1]);
  const word = words[0] ?? name;
  const all = characters(word);
  return all.length <= 2 ? word : first(word) || all[0];
}
function avatar(parent, o) {
  const name = o.text.normalize().trim() || "?";
  const short = initials(name);
  const upper = short.toUpperCase();
  const el2 = make(parent, "span", ["hel-avatar", `is-${o.size ?? "medium"}`], upper.length === short.length ? upper : short);
  el2.title = name;
  el2.setAttribute("role", "img");
  el2.setAttribute("aria-label", name);
  return el2;
}

// packages/ui/src/swatch.ts
var PROPERTY = {
  color: "background",
  radius: "border-radius",
  shadow: "box-shadow",
  size: "width",
  "font-family": "font-family",
  "font-size": "font-size",
  "font-weight": "font-weight"
};
function swatch(parent, o) {
  const el2 = make(parent, "span", ["hel-swatch", `is-${o.kind}`]);
  el2.title = o.title ?? o.value;
  el2.setAttribute("role", "img");
  el2.setAttribute("aria-label", o.label);
  const fill = make(el2, "span", ["hel-swatch-fill"], o.kind.startsWith("font-") ? "Aa" : void 0);
  fill.style.setProperty(PROPERTY[o.kind], o.value);
  return el2;
}

// packages/ui/src/picker-grid.ts
function pickerGrid(parent, o) {
  const el2 = make(parent, "div", ["hel-picker-grid"]);
  el2.setAttribute("role", "radiogroup");
  if (o.label) el2.setAttribute("aria-label", o.label);
  else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) el2.setAttribute("aria-labelledby", parent.dataset.labelledby);
  let current2 = o.value;
  const cells = [];
  const paint = () => {
    const checked = o.options.findIndex((x) => x.value === current2);
    cells.forEach((cell, i) => {
      cell.setAttribute("aria-checked", String(i === checked));
      cell.tabIndex = i === Math.max(checked, 0) ? 0 : -1;
    });
  };
  const pick = (i) => {
    const { value } = o.options[i];
    if (value === current2) return;
    current2 = value;
    paint();
    o.onChange(value);
  };
  o.options.forEach((opt, i) => {
    const cell = make(el2, "button", ["hel-picker-cell"]);
    cell.type = "button";
    cell.setAttribute("role", "radio");
    cell.setAttribute("aria-label", opt.label);
    cell.title = opt.label;
    if (opt.color !== void 0) {
      cell.classList.add("is-color");
      const dot = make(cell, "span", ["hel-picker-dot"]);
      dot.setAttribute("aria-hidden", "true");
      dot.style.background = opt.color;
    } else if (opt.icon) renderIcon(make(cell, "span", ["hel-picker-icon"]), opt.icon);
    cell.addEventListener("click", () => pick(i));
    cells.push(cell);
  });
  const rowStep = (from, by) => {
    const tops = [...new Set(cells.map((c2) => c2.offsetTop))].sort((a, b) => a - b);
    if (tops.length < 2) return (from + by + cells.length) % cells.length;
    const top = tops[(tops.indexOf(cells[from].offsetTop) + by + tops.length) % tops.length];
    const away = (i) => Math.abs(cells[i].offsetLeft - cells[from].offsetLeft);
    return cells.reduce((best, c2, i) => c2.offsetTop === top && (best === from || away(i) < away(best)) ? i : best, from);
  };
  el2.addEventListener("keydown", (e) => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const from = cells.indexOf(e.target);
    if (from < 0) return;
    const count = cells.length;
    let to;
    if (e.key === "ArrowRight") to = (from + 1) % count;
    else if (e.key === "ArrowLeft") to = (from - 1 + count) % count;
    else if (e.key === "ArrowDown") to = rowStep(from, 1);
    else if (e.key === "ArrowUp") to = rowStep(from, -1);
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = count - 1;
    else return;
    e.preventDefault();
    cells[to].focus();
    pick(to);
  });
  paint();
  return {
    el: el2,
    setValue(v) {
      current2 = v;
      paint();
    }
  };
}

// packages/ui/src/chat.ts
var folds = 0;
function chat(parent) {
  return list(make(parent, "div", ["hel-chat"]));
}
function list(el2) {
  return {
    el: el2,
    message(o = {}) {
      const side = o.side ?? "start";
      const row = make(el2, "div", ["hel-chat-message", `is-${side}`]);
      if (o.grouped) row.classList.add("is-grouped");
      if (o.tone === "warning") row.classList.add("is-warning");
      if (side === "start") {
        const avatar2 = make(row, "span", ["hel-avatar", "is-small", "hel-chat-avatar"]);
        avatar2.setAttribute("aria-hidden", "true");
        if (o.icon && !o.grouped) renderIcon(avatar2, o.icon);
      }
      const col = make(row, "div", ["hel-chat-column"]);
      const head = make(col, "div", ["hel-chat-head"]);
      if (side === "start" && !o.grouped) {
        if (o.author) make(head, "span", ["hel-chat-author"], o.author);
        if (o.meta) make(head, "span", ["hel-chat-meta"], o.meta);
      }
      const body = make(col, "div", ["hel-chat-bubble"]);
      const foot = make(col, "div", ["hel-chat-foot"]);
      if (side === "end" && o.meta) make(foot, "span", ["hel-chat-meta"], o.meta);
      const actions2 = make(row, "div", ["hel-chat-actions"]);
      return {
        el: row,
        head,
        body,
        foot,
        actions: actions2,
        quote(text, onClick) {
          const q = make(col, onClick ? "button" : "div", ["hel-chat-quote"], text);
          if (onClick) {
            q.type = "button";
            q.addEventListener("click", onClick);
          }
          col.insertBefore(q, body);
          return q;
        }
      };
    },
    system(text, o = {}) {
      const line = make(el2, "div", ["hel-chat-system"]);
      if (o.tone === "warning") line.classList.add("is-warning");
      const icon = o.icon ?? (o.tone === "warning" ? "triangle-alert" : void 0);
      if (icon) {
        const i = make(line, "span", ["hel-chat-system-icon"]);
        i.setAttribute("aria-hidden", "true");
        renderIcon(i, icon);
      }
      make(line, "span", ["hel-chat-system-text"], text);
      return line;
    },
    divider(text) {
      const line = make(el2, "div", ["hel-chat-divider"], text);
      line.setAttribute("role", "separator");
      return line;
    },
    fold(o) {
      const wrap = make(el2, "div", ["hel-chat-fold"]);
      const row = make(wrap, "div", ["hel-chat-system", "hel-chat-fold-row"]);
      if (o.more) make(row, "span", ["hel-chat-system-text"], o.summary);
      const toggle2 = make(row, "button", ["hel-chat-fold-toggle"], o.more ?? o.summary);
      toggle2.type = "button";
      const chevron = make(toggle2, "span", ["hel-chat-fold-chevron"]);
      chevron.setAttribute("aria-hidden", "true");
      renderIcon(chevron, "chevron-right");
      const inner = list(make(wrap, "div", ["hel-chat", "hel-chat-fold-body"]));
      inner.el.id = `hel-chat-fold-${++folds}`;
      toggle2.setAttribute("aria-controls", inner.el.id);
      const setOpen2 = (open) => {
        wrap.classList.toggle("is-open", open);
        toggle2.setAttribute("aria-expanded", String(open));
        inner.el.hidden = !open;
      };
      setOpen2(o.open ?? false);
      toggle2.addEventListener("click", () => {
        const next = !wrap.classList.contains("is-open");
        setOpen2(next);
        o.onToggle?.(next);
      });
      return { el: wrap, toggle: toggle2, body: inner, setOpen: setOpen2, isOpen: () => wrap.classList.contains("is-open") };
    }
  };
}

// packages/ui/src/omnibox.ts
var omniboxCounter = 0;
function omnibox(parent, o) {
  const id = `hel-omnibox-${++omniboxCounter}`;
  const placeholder = o.placeholder ?? "Search or enter address";
  const el2 = make(parent, "div", ["hel-omnibox"]);
  const iconEl = make(el2, "span", ["hel-omnibox-icon"]);
  iconEl.setAttribute("aria-hidden", "true");
  const chipSlot = make(el2, "span", ["hel-omnibox-scope"]);
  const locationEl = make(el2, "div", ["hel-omnibox-location"]);
  const input2 = make(el2, "input", ["hel-input", "hel-omnibox-input"]);
  input2.type = "text";
  input2.spellcheck = false;
  input2.autocomplete = "off";
  input2.placeholder = placeholder;
  input2.setAttribute("aria-label", o.label ?? placeholder);
  input2.setAttribute("role", "combobox");
  input2.setAttribute("aria-autocomplete", "list");
  input2.setAttribute("aria-expanded", "false");
  input2.setAttribute("aria-controls", `${id}-list`);
  input2.hidden = true;
  const listEl = make(el2, "div", ["hel-popover", "hel-omnibox-list"]);
  listEl.id = `${id}-list`;
  listEl.setAttribute("role", "listbox");
  listEl.hidden = true;
  const body = make(listEl, "div", ["hel-popover-body"]);
  let restIcon = o.icon;
  let opened = false;
  let current2 = null;
  let rows = [];
  let active = -1;
  const drawIcon = (name) => {
    iconEl.replaceChildren();
    renderIcon(iconEl, name);
  };
  drawIcon(restIcon);
  const ask2 = () => o.onQuery(input2.value, current2);
  const setActive = (i) => {
    rows[active]?.el.classList.remove("is-active");
    rows[active]?.el.setAttribute("aria-selected", "false");
    active = rows.length ? Math.max(0, Math.min(i, rows.length - 1)) : -1;
    const now = rows[active];
    if (!now) return input2.removeAttribute("aria-activedescendant");
    now.el.classList.add("is-active");
    now.el.setAttribute("aria-selected", "true");
    input2.setAttribute("aria-activedescendant", now.el.id);
    now.el.scrollIntoView?.({ block: "nearest" });
  };
  const place2 = () => {
    const anchor = o.listAnchor?.();
    if (!anchor || anchor === el2) {
      listEl.style.left = "";
      listEl.style.right = "";
      return;
    }
    const a = anchor.getBoundingClientRect();
    const b = el2.getBoundingClientRect();
    listEl.style.left = `${a.left - b.left}px`;
    listEl.style.right = `${b.right - a.right}px`;
  };
  const setScope = (scope) => {
    current2 = scope;
    chipSlot.replaceChildren();
    if (scope) chip(chipSlot, scope.label, { tone: "accent", onRemove: () => {
      setScope(null);
      input2.focus();
      ask2();
    } });
  };
  const choose2 = (i, evt) => {
    const hit = rows[i];
    if (!hit) return;
    close();
    o.onChoose(hit.row, evt);
  };
  const close = () => {
    if (!opened) return;
    opened = false;
    el2.classList.remove("is-open");
    input2.hidden = true;
    input2.value = "";
    locationEl.hidden = false;
    setScope(null);
    handle.setResults([]);
    drawIcon(restIcon);
    if (el2.ownerDocument.activeElement === input2) input2.blur();
    o.onOpenChange?.(false);
  };
  const open = (oo = {}) => {
    const was = opened;
    opened = true;
    el2.classList.add("is-open");
    locationEl.hidden = true;
    input2.hidden = false;
    drawIcon("search");
    setScope(oo.scope ?? null);
    input2.value = oo.text ?? "";
    input2.focus();
    input2.select();
    if (!was) o.onOpenChange?.(true);
    ask2();
  };
  el2.addEventListener("mousedown", (e) => {
    if (opened || e.button !== 0) return;
    e.preventDefault();
    open();
  });
  listEl.addEventListener("mousedown", (e) => e.preventDefault());
  input2.addEventListener("blur", () => close());
  input2.addEventListener("input", () => {
    const v = input2.value;
    const prefix = !current2 && o.prefixScopes ? Object.keys(o.prefixScopes).find((p2) => v.startsWith(p2)) : void 0;
    if (prefix) {
      setScope(o.prefixScopes[prefix]);
      input2.value = v.slice(prefix.length).trimStart();
    }
    ask2();
  });
  input2.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length) setActive((active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      choose2(Math.max(active, 0), e);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Backspace" && current2 && !input2.value) {
      e.preventDefault();
      setScope(null);
      ask2();
    }
  });
  const handle = {
    el: el2,
    iconEl,
    locationEl,
    input: input2,
    listEl,
    setIcon: (name) => {
      restIcon = name;
      if (!opened) drawIcon(name);
    },
    open,
    close,
    isOpen: () => opened,
    scope: () => current2,
    setScope: (scope) => {
      setScope(scope);
      if (opened) ask2();
    },
    setResults: (groups) => {
      body.replaceChildren();
      rows = [];
      active = -1;
      for (const g of groups) {
        if (!g.rows.length) continue;
        if (g.title) make(body, "div", ["hel-omnibox-group"], g.title).setAttribute("role", "presentation");
        for (const row of g.rows) {
          const i = rows.length;
          const r = make(body, "div", ["hel-list-row"]);
          r.id = `${id}-row-${i}`;
          r.setAttribute("role", "option");
          r.setAttribute("aria-selected", "false");
          r.title = row.title;
          if (row.icon) {
            const ic = make(r, "span", ["hel-list-row-icon"]);
            ic.setAttribute("aria-hidden", "true");
            renderIcon(ic, row.icon);
          }
          make(r, "div", ["hel-list-row-title"], row.title);
          if (row.hotkey) make(make(r, "div", ["hel-list-row-meta"]), "kbd", ["suggestion-hotkey"], row.hotkey);
          else if (row.meta) make(r, "div", ["hel-list-row-meta"], row.meta);
          r.addEventListener("mousemove", () => {
            if (active !== i) setActive(i);
          });
          r.addEventListener("click", (e) => choose2(i, e));
          rows.push({ row, el: r });
        }
      }
      const show = opened && rows.length > 0;
      listEl.hidden = !show;
      input2.setAttribute("aria-expanded", String(show));
      if (show) {
        place2();
        setActive(0);
      } else input2.removeAttribute("aria-activedescendant");
    }
  };
  return handle;
}

// packages/ui/src/thread.ts
function threadText(parent, text = "") {
  return make(parent, "div", ["hel-thread-text"], text);
}
function thread(parent, o = {}) {
  const max = o.maxIndent ?? 3;
  const list2 = (into, cls, depth) => {
    const el2 = make(into, "div", cls);
    return {
      el: el2,
      entry() {
        const entry = make(el2, "article", ["hel-thread-entry"]);
        let replies;
        return {
          el: entry,
          replies: () => replies ??= list2(entry, depth < max ? ["hel-thread-replies"] : ["hel-thread-replies", "is-flat"], depth + 1)
        };
      },
      event(text) {
        const line = make(el2, "div", ["hel-thread-event", "hel-thread-text"]);
        statusText(line, text);
        return line;
      }
    };
  };
  return list2(parent, ["hel-thread"], 0);
}

// packages/ui/src/code-block.ts
function codeBlock(parent, code, o = {}) {
  let host = parent;
  if (o.title !== void 0 || o.onCopy) {
    host = make(parent, "div", ["hel-code-frame"]);
    const head = make(host, "div", ["hel-code-head"]);
    make(head, "span", ["hel-code-title"], o.title ?? "");
    if (o.onCopy) {
      const copy = button(head, { variant: "icon", icon: "copy", label: `Copy ${(o.label ?? "code").toLowerCase()}`, onClick: () => o.onCopy?.(el2.textContent ?? "") });
      copy.el.classList.add("hel-code-copy");
    }
  }
  const el2 = make(host, "pre", ["hel-code-block"], code);
  el2.tabIndex = 0;
  el2.setAttribute("role", "group");
  el2.setAttribute("aria-label", o.label ?? "Code");
  return el2;
}

// packages/ui/src/media.ts
var cssUrl = (src) => `url("${src.replace(/["\\\n\r]/g, (c2) => encodeURIComponent(c2))}")`;
function artwork(parent, o) {
  const el2 = make(parent, o.onClick ? "a" : "div", ["hel-art"]);
  if (o.onClick) {
    const onClick = o.onClick;
    el2.setAttribute("href", "#");
    el2.title = o.tooltip ?? o.title;
    el2.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(e);
    });
  }
  const image = make(el2, "div", ["hel-art-image"]);
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", o.label ?? o.title);
  if (o.src) image.style.backgroundImage = cssUrl(o.src);
  else {
    el2.classList.add("is-missing");
    image.textContent = o.title;
  }
  return el2;
}
function mediaGrid(parent, o = {}) {
  const el2 = make(parent, "div", ["hel-media-grid", `is-${o.layout ?? "grid"}`]);
  if (o.minWidth !== void 0) el2.style.setProperty("--hel-media-min", `${o.minWidth}px`);
  return el2;
}
function mediaCard(parent, o) {
  const c2 = card(parent, { tone: o.selected ? "accent" : "default", compact: true });
  c2.el.classList.add("hel-media-card", `is-${o.layout ?? "tile"}`);
  if (o.plain) c2.el.classList.add("is-plain");
  if (o.focused) c2.el.classList.add("is-focused");
  const art = artwork(c2.el, o.art);
  c2.el.insertBefore(art, c2.body);
  if (o.title !== void 0) make(c2.body, "div", ["hel-media-title"], o.title).title = o.title;
  if (o.detail) make(c2.body, "div", ["hel-media-detail"], o.detail).title = o.detail;
  return { ...c2, art };
}

// packages/ui/src/figures.ts
function figures(parent, items, o = {}) {
  const el2 = make(parent, "div", ["hel-figures"]);
  if (o.columns) el2.classList.add("is-columns");
  for (const f of items) {
    const item = make(el2, f.onClick ? "a" : "span", ["hel-figure"]);
    if (f.key) item.dataset.key = f.key;
    if (f.label) {
      item.title = f.label;
      item.setAttribute("aria-label", `${f.label}: ${f.text}`);
    }
    if (f.icon !== void 0) {
      const icon = make(item, "span", ["hel-figure-icon"]);
      icon.setAttribute("aria-hidden", "true");
      if (typeof f.icon === "string") renderIcon(icon, f.icon);
      else icon.appendChild(f.icon);
    }
    make(item, "span", ["hel-figure-text"], f.text);
    if (f.onClick) {
      const onClick = f.onClick;
      item.setAttribute("href", "#");
      item.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      });
    }
  }
  return el2;
}
function rating(parent, o) {
  const max = o.max ?? 5;
  const el2 = make(parent, "span", ["hel-rating"]);
  el2.setAttribute("role", "img");
  const value = typeof o.value === "number" && Number.isFinite(o.value) && o.value > 0 ? Math.min(o.value, max) : 0;
  if (!value) {
    el2.classList.add("is-none");
    el2.setAttribute("aria-label", "Not rated");
    return el2;
  }
  el2.setAttribute("aria-label", `${value} of ${max} stars`);
  el2.title = `${value} / ${max}`;
  const stars = "\u2605".repeat(max);
  make(el2, "span", ["hel-rating-base"], stars);
  make(el2, "span", ["hel-rating-fill"], stars).style.width = `${value / max * 100}%`;
  return el2;
}
function statTiles(parent, tiles) {
  const el2 = make(parent, "div", ["hel-stats"]);
  for (const t of tiles) {
    const tile = make(el2, t.onClick ? "button" : "div", ["hel-stat"]);
    if (t.onClick) {
      tile.type = "button";
      tile.classList.add("is-clickable");
      tile.addEventListener("click", t.onClick);
    }
    if (t.title) tile.title = t.title;
    make(tile, "span", ["hel-stat-value"], t.value);
    make(tile, "span", ["hel-stat-label"], t.label);
  }
  return el2;
}
function sectionHeading(parent, o) {
  const level2 = o.level ?? 2;
  const el2 = make(parent, "div", ["hel-heading", `is-level-${level2}`]);
  if (o.icon) {
    el2.classList.add("has-icon");
    const icon = make(el2, "span", ["hel-heading-icon"]);
    icon.setAttribute("aria-hidden", "true");
    renderIcon(icon, o.icon);
  }
  const titleEl = make(el2, `h${level2}`, ["hel-heading-title"], o.title);
  if (o.extra !== void 0) make(el2, "span", ["hel-heading-extra"], o.extra);
  const actions2 = make(el2, "div", ["hel-heading-actions"]);
  return { el: el2, titleEl, actions: actions2 };
}

// packages/ui/src/month-grid.ts
var pad = (n) => String(n).padStart(2, "0");
var isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function drawEvent(parent, e) {
  const el2 = make(parent, e.onClick ? "a" : "div", ["hel-month-event"]);
  el2.title = e.tooltip ?? e.title;
  if (e.lead !== void 0) make(el2, "span", ["hel-month-event-lead"], e.lead);
  make(el2, "span", ["hel-month-event-title"], e.title);
  if (e.onClick) {
    const onClick = e.onClick;
    el2.setAttribute("href", "#");
    el2.addEventListener("click", (ev) => {
      ev.preventDefault();
      onClick(ev);
    });
  }
}
function monthGrid(parent, o) {
  const max = Math.max(1, o.max ?? 3);
  const weekStart = o.weekStart ?? 1;
  const today = isoDay(o.today ?? /* @__PURE__ */ new Date());
  const first = new Date(o.month.getFullYear(), o.month.getMonth(), 1);
  const last = new Date(o.month.getFullYear(), o.month.getMonth() + 1, 0);
  const start = shift(first, -((first.getDay() - weekStart + 7) % 7));
  const end = shift(last, (weekStart + 6 - last.getDay() + 7) % 7);
  const el2 = make(parent, "div", ["hel-month"]);
  el2.style.setProperty("--hel-month-rows", String(max));
  for (let i = 0; i < 7; i++) make(el2, "div", ["hel-month-weekday"], shift(start, i).toLocaleDateString(void 0, { weekday: "short" }));
  let open = null;
  for (let d = start; d <= end; d = shift(d, 1)) {
    const iso = isoDay(d);
    const inMonth = d.getMonth() === first.getMonth();
    const cell = make(el2, "div", ["hel-month-day"]);
    cell.dataset.day = iso;
    if (!inMonth) cell.classList.add("is-outside");
    if (iso === today) {
      cell.classList.add("is-today");
      cell.setAttribute("aria-current", "date");
    }
    make(cell, "div", ["hel-month-num"], String(d.getDate()));
    const slots = make(cell, "div", ["hel-month-events"]);
    if (!inMonth) continue;
    const events = o.events(iso);
    const shown = events.length > max ? events.slice(0, max - 1) : events;
    for (const e of shown) drawEvent(slots, e);
    if (events.length <= max) continue;
    const day = d;
    const more = button(slots, {
      text: `+${events.length - shown.length} more`,
      onClick: (ev) => {
        ev.stopPropagation();
        open?.close();
        open = popover(more.el, { title: `${day.toLocaleDateString(void 0, { weekday: "short", month: "short", day: "numeric" })} \xB7 ${events.length}` });
        const list2 = make(open.body, "div", ["hel-month-list"]);
        for (const e of events) drawEvent(list2, e);
      }
    });
    more.el.classList.add("hel-month-more");
  }
  return el2;
}

// packages/ui/src/key-value.ts
function keyValue(parent, rows) {
  const el2 = make(parent, "dl", ["hel-kv"]);
  for (const r of rows) {
    const row = make(el2, "div", ["hel-kv-row"]);
    make(row, "dt", ["hel-kv-key"], r.key);
    const value = make(row, "dd", ["hel-kv-value"]);
    const v = r.value;
    if (typeof v === "string" ? v === "" : Array.isArray(v) && v.length === 0) {
      value.classList.add("is-empty");
      value.textContent = r.empty ?? "None";
    } else if (typeof v === "string") {
      value.textContent = v;
    } else if (Array.isArray(v)) {
      const list2 = make(value, "ul", []);
      for (const item of v) {
        const li = make(list2, "li", [], item);
        if (r.isNew?.(item)) {
          const tone = r.newTone ?? "accent";
          li.classList.add("is-new");
          if (tone === "warning") li.classList.add("is-warning");
          li.append(" ");
          badge(li, "new", tone);
        }
      }
    } else {
      value.appendChild(v);
    }
  }
  return el2;
}

// packages/ui/src/actions.ts
var STANDARD_ACTIONS = {
  back: { icon: "chevron-left", label: "Back", variant: "icon" },
  close: { icon: "x", label: "Close", variant: "icon" },
  reset: { icon: "rotate-ccw", label: "Reset", variant: "link" },
  useDefault: { icon: "undo-2", label: "Use Default", variant: "link" },
  editInHome: { icon: "home", label: "Edit in Home", variant: "link" },
  configure: { icon: "settings", label: "Configure", variant: "icon" },
  turnOff: { icon: "power", label: "Turn off", variant: "icon" },
  delete: { icon: "trash-2", label: "Delete", variant: "danger" },
  open: { icon: "external-link", label: "Open", variant: "default" },
  remove: { icon: "circle-minus", label: "Remove", variant: "danger" },
  add: { icon: "plus", label: "Add", variant: "primary" },
  moveUp: { icon: "arrow-up", label: "Move up", variant: "icon" },
  moveDown: { icon: "arrow-down", label: "Move down", variant: "icon" },
  reconnect: { icon: "refresh-cw", label: "Reconnect", variant: "primary" },
  copy: { icon: "copy", label: "Copy", variant: "icon" }
};
var ACTION_CONFIRMS = {
  delete: (s) => ({ title: `Delete ${s}`, message: `Delete ${s}? This cannot be undone.`, action: "Delete" }),
  remove: (s) => ({ title: `Remove ${s}`, message: `Remove ${s}?`, action: "Remove" })
};

// packages/ui/src/pane-header.ts
function densityAction(density, onChange) {
  const detailed = density === "detailed";
  return {
    icon: detailed ? "align-justify" : "rows-2",
    label: detailed ? "Show one line per item" : "Show details per item",
    id: "density",
    onClick: () => onChange(detailed ? "compact" : "detailed")
  };
}
function paneHeader(contentEl, actions2) {
  const doc = contentEl.ownerDocument;
  const header = doc.createElement("div");
  header.className = "hel-pane-header nav-header";
  const bar = doc.createElement("div");
  bar.className = "nav-buttons-container";
  bar.setAttribute("role", "toolbar");
  header.appendChild(bar);
  for (const a of actions2) {
    const b = button(bar, { variant: "icon", icon: a.icon, label: a.label, onClick: (e) => a.onClick(e) });
    b.el.classList.add("nav-action-button");
    if (a.id) b.el.dataset.action = a.id;
  }
  contentEl.prepend(header);
  return header;
}

// packages/ui/src/pane.ts
var COMPACT_BELOW = 400;
var SLACK = 16;
var PLACEMENTS = { sidebar: "sidebar", dock: "bottom", embed: "embed", tab: "main", job: "main" };
function where(el2) {
  if (el2.closest(".mod-left-split")) return { region: "sidebar", side: "left" };
  if (el2.closest(".mod-right-split")) return { region: "sidebar", side: "right" };
  if (el2.closest(".mod-bottom-split")) return { region: "bottom", side: null };
  if (el2.closest(".mod-root")) return { region: "main", side: null };
  const region = PLACEMENTS[el2.ownerDocument.documentElement.dataset.placement ?? ""];
  return region ? { region, side: null } : null;
}
function pane(at, width, o, slack = 0) {
  const { region, side } = at ?? { region: "main", side: null };
  const below = o.compactBelow ?? COMPACT_BELOW;
  const compact = region === "sidebar" || below > 0 && width > 0 && width < below + slack;
  return { region, side, compact, width };
}
function paneContext(el2, o = {}) {
  return pane(where(el2), el2.clientWidth, o);
}
function watchPane(el2, onChange, o = {}) {
  let current2 = paneContext(el2, o);
  let width = current2.width;
  let stopped = false;
  const refresh = () => {
    if (stopped) return;
    const at = where(el2);
    if (!at && !el2.isConnected) return;
    width = el2.clientWidth || width;
    const previous = current2;
    const slack = previous.compact && previous.region !== "sidebar" ? SLACK : 0;
    current2 = { ...pane(at, width, o, slack), width: el2.clientWidth };
    if (current2.region !== previous.region || current2.side !== previous.side || current2.compact !== previous.compact) onChange(current2, previous);
  };
  const win = el2.ownerDocument.defaultView;
  const sizes = win?.ResizeObserver ? new win.ResizeObserver(refresh) : null;
  sizes?.observe(el2);
  const placement = win?.MutationObserver ? new win.MutationObserver(refresh) : null;
  placement?.observe(el2.ownerDocument.documentElement, { attributes: true, attributeFilter: ["data-placement"] });
  return {
    get pane() {
      return current2;
    },
    refresh,
    stop() {
      stopped = true;
      sizes?.disconnect();
      placement?.disconnect();
    }
  };
}

// packages/ui/src/format.ts
var FORMATS = { narrow: 0, medium: 480, wide: 760 };
var SLACK2 = 16;
function watchFormat(el2, onChange, o = {}) {
  const lines = Object.entries(o.formats ?? FORMATS).sort((a, b) => a[1] - b[1]);
  if (!lines.length) throw new Error("watchFormat: name at least one format");
  const reached = (width2) => lines.reduce((found, [, from], i) => width2 >= from ? i : found, 0);
  let width = el2.clientWidth;
  let measured = width > 0;
  let at = measured ? reached(width) : lines.length - 1;
  let stopped = false;
  let queued = false;
  const refresh = () => {
    if (stopped) return;
    width = el2.clientWidth;
    if (!width) return;
    let next = reached(width);
    if (measured && next > at) next = Math.max(at, reached(width - SLACK2));
    measured = true;
    if (next === at) return;
    const previous = lines[at][0];
    at = next;
    onChange(lines[at][0], previous);
  };
  const win = el2.ownerDocument.defaultView;
  const sizes = win?.ResizeObserver ? new win.ResizeObserver(() => {
    if (queued) return;
    queued = true;
    win.requestAnimationFrame(() => {
      queued = false;
      refresh();
    });
  }) : null;
  sizes?.observe(el2);
  return {
    get format() {
      return lines[at][0];
    },
    get width() {
      return width;
    },
    refresh,
    stop() {
      stopped = true;
      sizes?.disconnect();
    }
  };
}

// packages/ui/src/responsive.ts
function responsive(parent, o = {}) {
  const el2 = make(parent, "div", ["hel-responsive"]);
  let cleanup = null;
  let stopped = false;
  const clean = () => {
    const run = cleanup;
    cleanup = null;
    run?.();
  };
  let drawing = false;
  let again = false;
  const draw2 = () => {
    if (!o.render || stopped) return;
    if (drawing) {
      again = true;
      return;
    }
    drawing = true;
    try {
      for (let pass = 0; pass < 2 && !stopped; pass++) {
        again = false;
        clean();
        el2.replaceChildren();
        cleanup = o.render(el2, watch.format) || null;
        if (!again) break;
      }
    } finally {
      drawing = false;
      if (stopped) clean();
    }
  };
  const watch = watchFormat(el2, (format, previous) => {
    el2.dataset.format = format;
    o.onChange?.(format, previous);
    draw2();
  }, o);
  const stop = () => {
    stopped = true;
    watch.stop();
    clean();
  };
  el2.dataset.format = watch.format;
  try {
    draw2();
  } catch (e) {
    stop();
    throw e;
  }
  return {
    el: el2,
    get format() {
      return watch.format;
    },
    get width() {
      return watch.width;
    },
    refresh: () => watch.refresh(),
    redraw: draw2,
    stop
  };
}

// packages/ui/src/column-grid.ts
function columnGrid(parent, o = {}) {
  const el2 = make(parent, "div", ["hel-column-grid"]);
  if (o.min !== void 0) el2.style.setProperty("--hel-column-min", `${o.min}px`);
  return el2;
}

// packages/ui/src/master-detail.ts
function masterDetail(parent, o) {
  const el2 = make(parent, "div", ["hel-master-detail"]);
  if (o.masterWidth) el2.style.setProperty("--hel-master-width", `${o.masterWidth}px`);
  const pane2 = (cls) => make(el2, "div", ["hel-master-detail-pane", cls]);
  const left = pane2("hel-master-detail-master");
  const masterHeader = make(left, "div", ["hel-master-detail-header"]);
  const master = make(left, "div", ["hel-master-detail-body"]);
  const right = pane2("hel-master-detail-detail");
  const detailHeader = make(right, "div", ["hel-master-detail-header"]);
  const back = button(detailHeader, { variant: "icon", icon: "chevron-left", label: "Back", onClick: () => o.onBack() });
  back.el.classList.add("hel-master-detail-back");
  const detail = make(right, "div", ["hel-master-detail-body"]);
  let open = !!o.open;
  let single = false;
  let listScroll = 0;
  const paint = () => {
    el2.dataset.layout = single ? "single" : "split";
    el2.classList.toggle("is-open", open);
    back.el.hidden = !(single && open);
  };
  const watch = watchFormat(el2, (format) => {
    const was = single;
    single = format === "single";
    if (single && !was && open) listScroll = master.scrollTop;
    paint();
    if (!single && was && open) master.scrollTop = listScroll;
    if (single !== was) o.onLayout?.(single);
  }, { formats: { single: 0, split: o.splitFrom ?? 600 } });
  single = watch.format === "single";
  paint();
  return {
    el: el2,
    masterHeader,
    master,
    detailHeader,
    detail,
    back,
    get single() {
      return single;
    },
    get open() {
      return open;
    },
    setOpen(next) {
      if (next === open) return;
      if (next && single) listScroll = master.scrollTop;
      open = next;
      paint();
      if (!next && single) master.scrollTop = listScroll;
    },
    refresh: () => watch.refresh(),
    stop: () => watch.stop()
  };
}

// packages/ui/src/tooltip.ts
var TOOLTIP_DELAY = 500;
var WARM_MS = 300;
var EDGE = 4;
var STATE = /* @__PURE__ */ Symbol.for("helenite.ui.tooltip");
var BORROWED = "data-tooltip-title";
var OWNER = `[data-tip], [title], [${BORROWED}], button[aria-label], [role="button"][aria-label], .clickable-icon[aria-label]`;
function stateOf(doc) {
  const d = doc;
  return d[STATE] ??= { el: null, owner: null, hiddenAt: -Infinity, stop: null };
}
function tooltipPosition(target, tip, view, gap = 6) {
  const clamp = (v, size, span) => Math.max(EDGE, Math.min(v, span - size - EDGE));
  const left = clamp(target.left + target.width / 2 - tip.width / 2, tip.width, view.width);
  let top = target.bottom + gap;
  let above = false;
  if (top + tip.height > view.height - EDGE && target.top - tip.height - gap >= EDGE) {
    top = target.top - tip.height - gap;
    above = true;
  }
  return { left, top: clamp(top, tip.height, view.height), above };
}
function isIconButton(el2) {
  const button2 = el2.tagName === "BUTTON" || el2.getAttribute("role") === "button" || el2.classList.contains("clickable-icon");
  return button2 && !(el2.textContent ?? "").trim();
}
function tooltipText(el2) {
  const own = el2.getAttribute("data-tip") ?? el2.getAttribute("title") ?? el2.getAttribute(BORROWED);
  if (own) return own;
  return isIconButton(el2) ? el2.getAttribute("aria-label") ?? "" : "";
}
function cutTextAt(target) {
  let el2 = target;
  for (let depth = 0; el2 && depth < 4; depth++, el2 = el2.parentElement) {
    if (el2 === el2.ownerDocument.body || !el2.style) return null;
    if (el2.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el2.tagName)) return null;
    const style = el2.ownerDocument.defaultView?.getComputedStyle(el2);
    if (!style) return null;
    const clamp = style.getPropertyValue("-webkit-line-clamp");
    const cut = clamp && clamp !== "none" && el2.scrollHeight > el2.clientHeight + 1 || style.textOverflow === "ellipsis" && el2.scrollWidth > el2.clientWidth + 1;
    if (!cut) continue;
    const text = (el2.innerText || el2.textContent || "").replace(/\s+/g, " ").trim();
    return text ? { el: el2, text } : null;
  }
  return null;
}
function showTooltip(at, text, opts = {}) {
  const isEl = (v) => typeof v.getBoundingClientRect === "function";
  const doc = opts.document ?? (isEl(at) ? at.ownerDocument : document);
  if (!text) {
    hideTooltip(doc);
    return null;
  }
  const s = stateOf(doc);
  if (!s.el) {
    s.el = doc.createElement("div");
    s.el.className = "tooltip hel-tooltip";
    s.el.setAttribute("role", "tooltip");
  }
  const el2 = s.el;
  s.owner = opts.owner ?? null;
  el2.textContent = text;
  el2.style.left = "0px";
  el2.style.top = "0px";
  if (!el2.isConnected) doc.body.append(el2);
  const r = isEl(at) ? at.getBoundingClientRect() : at;
  const win = doc.defaultView;
  const box = el2.getBoundingClientRect();
  const pos = tooltipPosition(r, box, { width: win?.innerWidth ?? box.width, height: win?.innerHeight ?? box.height });
  el2.classList.toggle("mod-top", pos.above);
  el2.classList.toggle("mod-bottom", !pos.above);
  el2.style.left = `${pos.left}px`;
  el2.style.top = `${pos.top}px`;
  return el2;
}
function hideTooltip(doc = document, owner) {
  const s = stateOf(doc);
  if (!s.el?.isConnected || owner !== void 0 && s.owner !== owner) return;
  s.el.remove();
  s.owner = null;
  s.hiddenAt = Date.now();
}
function installTooltips(root, opts = {}) {
  const doc = root.nodeType === 9 ? root : root.ownerDocument;
  const win = doc.defaultView;
  const s = stateOf(doc);
  if (s.stop || !win) return () => {
  };
  const delay = opts.delay ?? TOOLTIP_DELAY;
  const owner = {};
  let timer = 0;
  let current2 = null;
  let restore = null;
  const hide = () => {
    win.clearTimeout(timer);
    timer = 0;
    current2 = null;
    restore?.();
    restore = null;
    hideTooltip(doc, owner);
  };
  const borrow = (el2) => {
    const title = el2.getAttribute("title");
    if (!title) return;
    el2.removeAttribute("title");
    el2.setAttribute(BORROWED, title);
    restore = () => {
      el2.removeAttribute(BORROWED);
      if (!el2.hasAttribute("title")) el2.setAttribute("title", title);
    };
  };
  const onOver = (e) => {
    const target = e.target;
    if (!target?.closest || !root.contains(target)) return;
    const labelled = target.closest(OWNER);
    const el2 = labelled && root.contains(labelled) ? labelled : cutTextAt(target)?.el ?? null;
    if (el2 === current2) return;
    hide();
    if (!el2) return;
    const text = el2 === labelled ? tooltipText(el2) : cutTextAt(target)?.text ?? "";
    if (!text) return;
    borrow(el2);
    current2 = el2;
    const show = () => {
      timer = 0;
      const other = s.el?.isConnected && s.owner !== null && s.owner !== owner;
      if (current2 === el2 && el2.isConnected && !other) showTooltip(el2, text, { owner });
    };
    const warm = s.el?.isConnected || Date.now() - s.hiddenAt < WARM_MS;
    if (warm || delay <= 0) show();
    else timer = win.setTimeout(show, delay);
  };
  const onOut = (e) => {
    if (current2 && !current2.contains(e.relatedTarget)) hide();
  };
  doc.addEventListener("mouseover", onOver, true);
  doc.addEventListener("mouseout", onOut, true);
  doc.addEventListener("mousedown", hide, true);
  doc.addEventListener("keydown", hide, true);
  win.addEventListener("scroll", hide, true);
  win.addEventListener("blur", hide);
  const stop = () => {
    doc.removeEventListener("mouseover", onOver, true);
    doc.removeEventListener("mouseout", onOut, true);
    doc.removeEventListener("mousedown", hide, true);
    doc.removeEventListener("keydown", hide, true);
    win.removeEventListener("scroll", hide, true);
    win.removeEventListener("blur", hide);
    hide();
    if (s.stop === stop) s.stop = null;
  };
  s.stop = stop;
  return stop;
}

// packages/ui-kit/src/bridge.ts
var current = null;
var listeners = [];
function setBridge(api) {
  if (api === current) return;
  current = api;
  for (const l2 of listeners) l2();
}
function onBridge(fn) {
  listeners.push(fn);
}
function peekBridge() {
  return current;
}
function getBridge() {
  if (!current) throw new Error("ui-kit: no host bridge. Call setBridge(api) with the app's capability api first.");
  return current;
}
var modal = (spec) => getBridge().ui.modal(spec);
var notice = (text, opts) => {
  void getBridge().ui.notice(text, opts);
};
async function copyText(text, done = "Copied") {
  const ui = getBridge().ui;
  try {
    if (!ui.copy) throw new Error("no clipboard");
    await ui.copy(String(text));
  } catch {
    notice("Could not copy. Select the text and press \u2318C or Ctrl+C.", { kind: "error" });
    return false;
  }
  notice(done, { kind: "success", timeoutMs: 2e3 });
  return true;
}
var ACTION = "action";
var actions = (o) => [
  { id: "cancel", label: o.cancel ?? "Cancel" },
  o.danger ? { id: ACTION, label: o.action, danger: true } : { id: ACTION, label: o.action, primary: true }
];
async function confirm(o) {
  const r = await modal({ title: o.title, body: [{ text: o.message }], actions: actions(o) });
  return r.action === ACTION;
}
async function prompt(o) {
  const r = await modal({
    title: o.title,
    fields: [{ id: "v", kind: "text", label: o.label ?? "", value: o.value, placeholder: o.placeholder }],
    actions: actions(o)
  });
  return r.action === ACTION ? String(r.values.v ?? "") : null;
}
async function choose(o) {
  const r = await modal({
    title: o.title,
    fields: [{ id: "choice", kind: "choice", options: o.options.map((x) => ({ value: x.value, label: x.text, detail: x.detail, disabled: x.disabled })) }],
    actions: actions({ action: "Select" }),
    width: "wide"
  });
  return r.action === ACTION ? String(r.values.choice ?? "") || null : null;
}
async function form(o) {
  const r = await modal({ title: o.title, fields: o.fields, actions: actions(o) });
  return r.action === ACTION ? r.values : null;
}
async function menu(items, at, o = {}) {
  const id = await getBridge().ui.menu({
    items: items.map((it, i) => it === "separator" ? { separator: true } : { id: String(i), label: it.title, icon: it.icon, danger: it.danger, disabled: it.disabled, checked: it.checked }),
    at,
    ...o.width ? { width: o.width } : {}
  });
  const chosen = id == null ? void 0 : items[Number(id)];
  if (chosen && chosen !== "separator") await chosen.onClick();
}
setMenuRenderer((items, at, o) => {
  menu(items, "clientX" in at ? { x: at.clientX, y: at.clientY } : at, { width: o?.width }).catch((err) => console.error(err));
});
function promptSecret(name) {
  const api = getBridge();
  if (!api.secrets) throw new Error("ui-kit: this host has no secrets.prompt");
  return api.secrets.prompt(name);
}
function openUrl(url) {
  getBridge().workspace?.openUrl(url);
}

// packages/ui-kit/src/icons.ts
var p = (d) => ["path", { d }];
var c = (cx, cy, r) => ["circle", { cx: String(cx), cy: String(cy), r: String(r) }];
var l = (x1, y1, x2, y2) => ["line", { x1: String(x1), y1: String(y1), x2: String(x2), y2: String(y2) }];
var KIT_ICONS = {
  "chevron-left": [p("m15 18-6-6 6-6")],
  "chevron-right": [p("m9 18 6-6-6-6")],
  "chevron-down": [p("m6 9 6 6 6-6")],
  x: [p("M18 6 6 18"), p("m6 6 12 12")],
  "rotate-ccw": [p("M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"), p("M3 3v5h5")],
  "undo-2": [p("M9 14 4 9l5-5"), p("M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11")],
  home: [p("M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"), p("M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z")],
  settings: [
    p("M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"),
    c(12, 12, 3)
  ],
  power: [p("M12 2v10"), p("M18.4 6.6a9 9 0 1 1-12.77.04")],
  "trash-2": [p("M3 6h18"), p("M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"), p("M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"), l(10, 11, 10, 17), l(14, 11, 14, 17)],
  "external-link": [p("M15 3h6v6"), p("M10 14 21 3"), p("M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6")],
  "circle-minus": [c(12, 12, 10), p("M8 12h8")],
  "arrow-up": [p("m5 12 7-7 7 7"), p("M12 19V5")],
  "arrow-down": [p("M12 5v14"), p("m19 12-7 7-7-7")],
  "refresh-cw": [p("M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"), p("M21 3v5h-5"), p("M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"), p("M8 16H3v5")],
  "more-horizontal": [c(12, 12, 1), c(19, 12, 1), c(5, 12, 1)],
  check: [p("M20 6 9 17l-5-5")],
  plus: [p("M5 12h14"), p("M12 5v14")],
  copy: [["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" }], p("M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2")],
  search: [c(11, 11, 8), p("m21 21-4.3-4.3")],
  // densityAction's two states
  "align-justify": [l(3, 6, 21, 6), l(3, 12, 21, 12), l(3, 18, 21, 18)],
  "rows-2": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], p("M3 12h18")],
  // toc's Hide and Show buttons
  "panel-left-close": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], p("M9 3v18"), p("m16 15-3-3 3-3")],
  "panel-left-open": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], p("M9 3v18"), p("m14 9 3 3-3 3")]
};
var SVG = "http://www.w3.org/2000/svg";
var NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
var BATCH = 100;
var iconName = (id) => id.replace(/^lucide-/, "");
var draw = (el2, name, shapes) => {
  const doc = el2.ownerDocument;
  const svg = doc.createElementNS(SVG, "svg");
  const attrs = {
    xmlns: SVG,
    width: "24",
    height: "24",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    class: `svg-icon lucide-${name}`,
    "aria-hidden": "true"
  };
  for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
  for (const [tag, a] of shapes) {
    const shape = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(a)) shape.setAttribute(k, v);
    svg.appendChild(shape);
  }
  return svg;
};
var drawLate = (el2, name, shapes) => {
  el2.querySelector(":scope > svg.svg-icon")?.remove();
  el2.prepend(draw(el2, name, shapes));
};
var answers = /* @__PURE__ */ new Map();
var waiting = /* @__PURE__ */ new Map();
var scheduled = false;
function schedule() {
  if (scheduled || !waiting.size) return;
  scheduled = true;
  queueMicrotask(ask);
}
function ask() {
  scheduled = false;
  const ui = peekBridge()?.ui;
  if (!ui) return;
  const asked = waiting;
  waiting = /* @__PURE__ */ new Map();
  if (!ui.icons) return;
  const names = [...asked.keys()];
  for (let i = 0; i < names.length; i += BATCH) {
    const batch = names.slice(i, i + BATCH);
    ui.icons(batch).then((found) => {
      for (const name of batch) {
        const shapes = Object.hasOwn(found, name) ? found[name] : null;
        answers.set(name, shapes);
        if (!shapes) continue;
        for (const el2 of asked.get(name)) if (iconName(el2.dataset.icon ?? "") === name) drawLate(el2, name, shapes);
      }
    }).catch((err) => console.error(err));
  }
}
onBridge(() => {
  answers.clear();
  schedule();
});
var kitIconRenderer = (el2, id) => {
  el2.dataset.icon = id;
  const name = iconName(id);
  const shapes = Object.hasOwn(KIT_ICONS, name) ? KIT_ICONS[name] : answers.get(name);
  if (shapes) return el2.replaceChildren(draw(el2, name, shapes));
  el2.querySelector(":scope > svg.svg-icon")?.remove();
  if (shapes === null || !NAME.test(name)) return;
  let els = waiting.get(name);
  if (!els) waiting.set(name, els = /* @__PURE__ */ new Set());
  els.add(el2);
  schedule();
};
setIconRenderer(kitIconRenderer);

// packages/ui-kit/src/dom.ts
function h(tag, props = {}, ...kids) {
  const el2 = document.createElement(tag);
  if (props.cls) el2.className = Array.isArray(props.cls) ? props.cls.filter(Boolean).join(" ") : props.cls;
  if (props.text != null) el2.textContent = String(props.text);
  for (const [k, v] of Object.entries(props.attr ?? {})) {
    if (v == null) continue;
    if (k.startsWith("aria-")) el2.setAttribute(k, String(v));
    else if (v !== false) el2.setAttribute(k, v === true ? "" : String(v));
  }
  for (const [k, fn] of Object.entries(props.on ?? {})) el2.addEventListener(k, fn);
  for (const [k, v] of Object.entries(props.style ?? {})) el2.style.setProperty(k, v);
  append(el2, kids);
  return el2;
}
function append(el2, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el2, k);
    else el2.appendChild(typeof k === "object" ? k : document.createTextNode(String(k)));
  }
}
function clear(el2) {
  while (el2.firstChild) el2.removeChild(el2.firstChild);
}
var uid = 0;
var nextId = (p2 = "hel") => `${p2}-${++uid}`;
function installObsidianDom(win = window) {
  const { Node, HTMLElement, DocumentFragment, document: document2 } = win;
  const apply = (el2, o) => {
    if (o == null) return el2;
    if (typeof o === "string") o = { cls: o };
    if (o.cls) el2.className = Array.isArray(o.cls) ? o.cls.join(" ") : o.cls;
    if (o.text != null) el2.textContent = String(o.text);
    if (o.title != null) el2.title = o.title;
    for (const k of ["href", "type", "value", "placeholder"]) if (o[k] != null) el2.setAttribute(k, o[k]);
    for (const [k, v] of Object.entries(o.attr ?? {})) if (v != null && v !== false) el2.setAttribute(k, v === true ? "" : String(v));
    return el2;
  };
  const createEl = (tag, o, cb) => {
    const el2 = apply(document2.createElement(tag), o);
    if (o?.parent) o.prepend ? o.parent.prepend(el2) : o.parent.append(el2);
    cb?.(el2);
    return el2;
  };
  const methods = {
    createEl(tag, o, cb) {
      const el2 = createEl(tag, o);
      this.appendChild(el2);
      cb?.(el2);
      return el2;
    },
    createDiv(o, cb) {
      return this.createEl("div", o, cb);
    },
    createSpan(o, cb) {
      return this.createEl("span", o, cb);
    },
    empty() {
      clear(this);
    },
    setText(t) {
      this.textContent = String(t ?? "");
    }
  };
  for (const proto of [Node.prototype, DocumentFragment.prototype]) {
    for (const [k, fn] of Object.entries(methods)) Object.defineProperty(proto, k, { value: fn, configurable: true, writable: true });
  }
  Object.assign(HTMLElement.prototype, {
    addClass(...c2) {
      this.classList.add(...c2);
    },
    removeClass(...c2) {
      this.classList.remove(...c2);
    },
    toggleClass(c2, on) {
      this.classList.toggle(c2, on);
    },
    hasClass(c2) {
      return this.classList.contains(c2);
    },
    setAttr(k, v) {
      v == null ? this.removeAttribute(k) : this.setAttribute(k, v);
    },
    show() {
      this.style.display = "";
    },
    hide() {
      this.style.display = "none";
    }
  });
  Object.assign(win, {
    createEl,
    createDiv: (o, cb) => createEl("div", o, cb),
    createSpan: (o, cb) => createEl("span", o, cb),
    createFragment: (cb) => {
      const f = document2.createDocumentFragment();
      cb?.(f);
      return f;
    }
  });
}

// packages/ui-kit/src/components/cards.ts
function poster(item, cls) {
  const box = h("div", { cls });
  const fallback = () => {
    box.classList.add("is-fallback");
    clear(box);
    box.append(h("span", { cls: "hel-poster-initial", text: item.title.slice(0, 1).toUpperCase() }));
  };
  if (!item.image) {
    fallback();
    return box;
  }
  const img = h("img", { attr: { src: item.image, alt: "", loading: "lazy", draggable: false }, on: { error: fallback } });
  box.append(img);
  return box;
}
function cardGrid(o) {
  const el2 = h("div", { cls: "hel-cards", attr: { role: "list" }, style: { "--hel-card-min": `${o.minWidth ?? 150}px` } });
  let items = o.items;
  const draw2 = () => {
    clear(el2);
    if (!items.length && o.empty) {
      el2.append(o.empty);
      return;
    }
    for (const it of items) {
      const card2 = h(
        "div",
        { cls: "hel-card", attr: { role: "listitem", "data-id": it.id } },
        h(
          "button",
          {
            cls: "hel-card-main",
            attr: { type: "button", "aria-label": it.title },
            on: { click: () => o.onSelect?.(it) }
          },
          poster(it, "hel-card-poster"),
          h(
            "div",
            { cls: "hel-card-body" },
            h("div", { cls: "hel-card-title", text: it.title }),
            it.subtitle ? h("div", { cls: "hel-card-sub", text: it.subtitle }) : null,
            it.meta ? h("div", { cls: "hel-card-meta", text: it.meta }) : null,
            it.badges?.length ? h("div", { cls: "hel-card-badges" }, it.badges.map((b) => h("span", { cls: "hel-badge", text: b }))) : null
          )
        ),
        o.onRemove ? h("button", { cls: "hel-card-remove", text: "\u2715", attr: { type: "button", "aria-label": `Remove ${it.title}`, title: "Remove" }, on: { click: () => o.onRemove(it) } }) : null
      );
      el2.append(card2);
    }
  };
  draw2();
  return { el: el2, setItems(n) {
    items = n;
    draw2();
  }, destroy: () => clear(el2) };
}
function posterRow(o) {
  const el2 = h("section", { cls: "hel-poster-row" });
  let items = o.items;
  const draw2 = () => {
    clear(el2);
    if (o.title) el2.append(h("h3", { cls: "hel-row-title", text: o.title }));
    const track = h("div", { cls: "hel-row-track", attr: { role: "list", tabindex: 0 } });
    for (const it of items) {
      track.append(h(
        "button",
        { cls: "hel-poster-item", attr: { type: "button", role: "listitem", "data-id": it.id, "aria-label": it.title }, on: { click: () => o.onSelect?.(it) } },
        poster(it, "hel-poster"),
        h("div", { cls: "hel-poster-title", text: it.title }),
        it.subtitle ? h("div", { cls: "hel-poster-sub", text: it.subtitle }) : null
      ));
    }
    el2.append(track);
  };
  draw2();
  return { el: el2, setItems(n) {
    items = n;
    draw2();
  }, destroy: () => clear(el2) };
}

// packages/ui-kit/src/components/picker.ts
function picker(o) {
  let options = o.options;
  let value = o.value;
  let q = "";
  let active = 0;
  const listId = nextId("hel-pick");
  const el2 = h("div", { cls: "hel-picker" });
  const list2 = h("div", { cls: "hel-picker-list", attr: { role: "listbox", id: listId, "aria-label": o.label, tabindex: o.searchable ? -1 : 0 } });
  const search = o.searchable ? h("input", { cls: "hel-input hel-picker-search", attr: { type: "search", placeholder: "Filter\u2026", "aria-label": "Filter", "aria-controls": listId }, on: { input: (e) => {
    q = e.target.value;
    active = 0;
    draw2();
  } } }) : null;
  if (search) el2.append(search);
  el2.append(list2);
  const visible = () => options.filter((x) => !q || `${x.label} ${x.detail ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const choose2 = (opt) => {
    if (opt.disabled) return;
    value = opt.value;
    draw2();
    o.onChange?.(opt.value);
  };
  function draw2() {
    clear(list2);
    const vis = visible();
    active = Math.min(active, Math.max(0, vis.length - 1));
    vis.forEach((opt, i) => {
      list2.append(h("div", {
        cls: ["hel-option", opt.value === value && "is-selected", i === active && "is-active", opt.disabled && "is-disabled"].filter(Boolean),
        attr: { role: "option", "aria-selected": opt.value === value, "aria-disabled": opt.disabled, "data-value": opt.value },
        on: { click: () => choose2(opt) }
      }, h("span", { cls: "hel-option-label", text: opt.label }), opt.detail ? h("span", { cls: "hel-option-detail", text: opt.detail }) : null));
    });
    if (!vis.length) list2.append(h("div", { cls: "hel-option-none", text: "No matches" }));
  }
  el2.addEventListener("keydown", (e) => {
    const vis = visible();
    if (e.key === "ArrowDown") active = Math.min(vis.length - 1, active + 1);
    else if (e.key === "ArrowUp") active = Math.max(0, active - 1);
    else if (e.key === "Enter") {
      if (vis[active]) choose2(vis[active]);
      e.preventDefault();
      return;
    } else return;
    e.preventDefault();
    draw2();
  });
  draw2();
  return {
    el: el2,
    value: () => value,
    setValue(v) {
      value = v;
      draw2();
    },
    setOptions(n) {
      options = n;
      draw2();
    },
    destroy: () => clear(el2)
  };
}

// packages/ui-kit/src/components/calendar.ts
function isoDay2(d) {
  const p2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
var addDays = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return x;
};
function calendarStrip(o) {
  let start = o.start ?? o.today ?? /* @__PURE__ */ new Date();
  let events = o.events ?? [];
  let selected = o.selected;
  const n = o.days ?? 7;
  const todayIso = isoDay2(o.today ?? /* @__PURE__ */ new Date());
  const el2 = h("div", { cls: "hel-cal", attr: { role: "group", "aria-label": "Calendar strip" } });
  const draw2 = () => {
    clear(el2);
    for (let i = 0; i < n; i++) {
      const d = addDays(start, i);
      const iso = isoDay2(d);
      const evs = events.filter((e) => e.date === iso);
      el2.append(h(
        "button",
        {
          cls: ["hel-cal-day", iso === todayIso && "is-today", iso === selected && "is-selected", evs.length && "has-events"].filter(Boolean),
          attr: { type: "button", "data-day": iso, "aria-pressed": iso === selected, "aria-label": `${d.toDateString()}${evs.length ? `, ${evs.length} event${evs.length > 1 ? "s" : ""}` : ""}` },
          on: { click: () => select(iso, true) }
        },
        h("span", { cls: "hel-cal-dow", text: d.toLocaleDateString(void 0, { weekday: "short" }) }),
        h("span", { cls: "hel-cal-num", text: d.getDate() }),
        h("span", { cls: "hel-cal-dots", attr: { "aria-hidden": true } }, evs.slice(0, 3).map((e) => h("i", { cls: ["hel-dot", e.kind && `hel-dot-${e.kind}`].filter(Boolean) }))),
        evs.length > 3 ? h("span", { cls: "hel-cal-more", text: `+${evs.length - 3}` }) : null
      ));
    }
  };
  function select(day, notify = false) {
    selected = day;
    draw2();
    if (notify) o.onSelect?.(day, events.filter((e) => e.date === day));
  }
  draw2();
  return { el: el2, setEvents(e) {
    events = e;
    draw2();
  }, select: (d) => select(d), setStart(s) {
    start = s;
    draw2();
  }, destroy: () => clear(el2) };
}

// packages/ui-kit/src/components/actions.ts
function action(parent, id, o) {
  const std = STANDARD_ACTIONS[id];
  const label = o.label ?? std.label;
  const variant = o.variant ?? std.variant;
  let onClick = o.onClick;
  const copy = ACTION_CONFIRMS[id];
  if (copy) {
    const { subject } = o;
    if (!subject) throw new Error(`ui-kit action: ${id} needs a subject`);
    const d = copy(subject);
    onClick = async () => {
      const ok = await confirm({ title: o.title ?? d.title, message: o.message ?? d.message, action: o.confirmText ?? d.action, danger: true });
      if (ok) await o.onClick();
    };
  }
  return button(parent, { variant, icon: std.icon, label, ...variant === "icon" ? {} : { text: label }, onClick });
}
function openUnder(anchor, items) {
  const r = anchor.getBoundingClientRect();
  menu(items, { x: r.left, y: r.bottom }).catch((err) => console.error(err));
}
function moreButton(parent, items, label = "More") {
  const handle = button(parent, { variant: "icon", icon: "more-horizontal", label, onClick: () => openUnder(handle.el, items()) });
  return handle;
}
function menuButton(parent, o) {
  const handle = button(parent, { text: o.text, variant: o.variant, onClick: () => openUnder(handle.el, o.items()) });
  handle.el.classList.add("is-menu");
  handle.el.setAttribute("aria-haspopup", "menu");
  return handle;
}

// packages/ui-kit/src/components/frame-dialog.ts
function frameDialog(o) {
  const body = h("div", { cls: "modal-content" });
  const modal2 = h("div", { cls: ["modal", "hel-frame-dialog-box"], attr: { role: "dialog", "aria-modal": "true", "aria-label": o.label, tabindex: -1 } }, body);
  const el2 = h("div", { cls: ["modal-container", "mod-dim", "hel-frame-dialog"] }, h("div", { cls: "modal-bg", on: { click: () => o.onClose() } }), modal2);
  el2.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    o.onClose();
  });
  document.body.append(el2);
  modal2.focus();
  return { el: el2, modal: modal2, body, destroy: () => el2.remove() };
}
export {
  ACTION_CONFIRMS,
  FORMATS,
  KIT_ICONS,
  STANDARD_ACTIONS,
  TOOLTIP_DELAY,
  action,
  addDays,
  append,
  artwork,
  avatar,
  badge,
  barChart,
  board,
  button,
  calendarStrip,
  callout,
  card,
  cardGrid,
  chat,
  checkList,
  chip,
  choiceList,
  choose,
  clear,
  codeBlock,
  columnGrid,
  composer,
  confirm,
  copyText,
  countBadge,
  densityAction,
  disclosure,
  drawFields,
  dropdown,
  emptyState,
  errorState,
  field,
  figures,
  form,
  frameDialog,
  getBridge,
  h,
  hero,
  hideTooltip,
  installObsidianDom,
  installTooltips,
  isoDay2 as isoDay,
  keyValue,
  kitIconRenderer,
  listGroup,
  listRow,
  loadingLine,
  loadingState,
  masterDetail,
  mediaCard,
  mediaGrid,
  menu,
  menuButton,
  meter,
  modal,
  monthGrid,
  moreButton,
  nextId,
  notice,
  omnibox,
  onBridge,
  openMenu,
  openUrl,
  paneContext,
  paneHeader,
  peekBridge,
  picker,
  pickerGrid,
  popover,
  posterRow,
  prompt,
  promptSecret,
  rating,
  renderIcon,
  responsive,
  searchInput,
  sectionHeading,
  segmented,
  selectMenu,
  setBridge,
  setIconRenderer,
  setMenuRenderer,
  showTooltip,
  slider,
  sliderFill,
  sliderValue,
  statTiles,
  statusDot,
  statusText,
  swatch,
  table,
  tabs,
  textInput,
  thread,
  threadText,
  toc,
  toggle,
  toolbar,
  tooltipPosition,
  tooltipText,
  watchFormat,
  watchPane
};
