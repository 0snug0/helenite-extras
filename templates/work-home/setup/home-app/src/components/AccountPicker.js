// Picks a customer account as you type: the vault's accounts filter at once, Salesforce's follow a moment after you
// stop typing, and what you typed is always there to use as it is. Up and Down move, Enter picks, Escape closes.

export const SEARCH_DELAY_MS = 300;
const MAX_LOCAL = 8;
const MAX_REMOTE = 8;

/** The names that match `query`, names that start with it first, at most `max`; everything (up to `max`) for no query. */
export function rankAccounts(names, query, max = MAX_LOCAL) {
	const q = String(query ?? "").trim().toLowerCase();
	if (!q) return names.slice(0, max);
	const starts = [];
	const has = [];
	for (const n of names) {
		const i = n.toLowerCase().indexOf(q);
		if (i === 0) starts.push(n);
		else if (i > 0) has.push(n);
	}
	return [...starts, ...has].slice(0, max);
}

/**
 * The rows to show: the vault's matches, then Salesforce's that the vault does not have, then what was typed (unless it is
 * already one of the rows, ignoring case). Each row is `{ name, source: "vault" | "salesforce" | "typed" }`.
 */
export function pickerRows({ names, remote = [], query }) {
	const typed = String(query ?? "").trim();
	const rows = rankAccounts(names, typed).map((name) => ({ name, source: "vault" }));
	const have = new Set(rows.map((r) => r.name.toLowerCase()));
	for (const a of remote) {
		const name = String(a?.name ?? "").trim();
		if (!name || have.has(name.toLowerCase())) continue;
		have.add(name.toLowerCase());
		rows.push({ name, source: "salesforce" });
		if (rows.filter((r) => r.source === "salesforce").length >= MAX_REMOTE) break;
	}
	if (typed && !have.has(typed.toLowerCase())) rows.push({ name: typed, source: "typed" });
	return rows;
}

const SOURCE_LABEL = { vault: "In your project", salesforce: "Salesforce", typed: "As typed" };

/**
 * Opens the picker under `anchor`. `search(query)` resolves Salesforce matches (`[{ name }]`) and may reject (no bridge);
 * `onPick(name)` gets the choice. Returns a function that closes it.
 */
export function openAccountPicker(anchor, { title, names, seed = "", search, onPick }) {
	const doc = anchor.ownerDocument;
	const win = doc.defaultView;
	const el = (parent, tag, cls, text) => {
		const e = doc.createElement(tag);
		if (cls) e.className = cls;
		if (text !== undefined) e.textContent = text;
		parent.appendChild(e);
		return e;
	};
	const panel = el(doc.body, "div", "home-picker");
	panel.setAttribute("role", "dialog");
	panel.setAttribute("aria-label", title);
	el(panel, "div", "home-picker-title", title);
	const input = el(panel, "input", "home-picker-input");
	input.type = "text";
	input.placeholder = "Search accounts";
	input.value = seed;
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-expanded", "true");
	input.setAttribute("aria-autocomplete", "list");
	const list = el(panel, "div", "home-picker-list");
	list.setAttribute("role", "listbox");
	const status = el(panel, "div", "home-picker-status");

	let remote = [];
	let searching = false;
	let failed = "";
	let rows = [];
	let active = 0;
	let seq = 0;
	let timer = 0;
	let closed = false;

	const close = () => {
		if (closed) return;
		closed = true;
		win.clearTimeout(timer);
		doc.removeEventListener("mousedown", onOutside, true);
		panel.remove();
	};
	const pick = (row) => { close(); onPick(row.name); };

	const draw = () => {
		rows = pickerRows({ names, remote, query: input.value });
		active = Math.min(active, Math.max(0, rows.length - 1));
		list.replaceChildren();
		let last = "";
		rows.forEach((row, i) => {
			if (row.source !== last) { el(list, "div", "home-picker-group", SOURCE_LABEL[row.source]); last = row.source; }
			const item = el(list, "div", `home-picker-item${i === active ? " is-active" : ""}`);
			item.setAttribute("role", "option");
			item.setAttribute("aria-selected", String(i === active));
			if (row.source === "typed") { el(item, "span", "home-picker-use", "Use "); el(item, "span", "home-picker-name", `"${row.name}"`); }
			else el(item, "span", "home-picker-name", row.name);
			item.addEventListener("mousedown", (e) => { e.preventDefault(); pick(row); });
			item.addEventListener("mousemove", () => { if (active !== i) { active = i; draw(); } });
		});
		status.textContent = searching ? "Searching Salesforce…" : failed;
		status.hidden = !status.textContent;
		list.querySelector(".is-active")?.scrollIntoView?.({ block: "nearest" });
	};

	const lookup = () => {
		win.clearTimeout(timer);
		const q = input.value.trim();
		remote = [];
		failed = "";
		if (q.length < 2 || !search) { searching = false; draw(); return; }
		searching = true;
		const mine = ++seq;
		timer = win.setTimeout(async () => {
			try {
				const found = await search(q);
				if (mine !== seq || closed) return;
				remote = Array.isArray(found) ? found : [];
			} catch (e) {
				if (mine !== seq || closed) return;
				failed = e?.code === "bridge-missing" ? "Salesforce is not available: Work Bridge is not running." : `Salesforce search failed: ${e?.message ?? e}`;
			}
			searching = false;
			draw();
		}, SEARCH_DELAY_MS);
		draw();
	};

	input.addEventListener("input", () => { active = 0; lookup(); });
	input.addEventListener("keydown", (e) => {
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			if (rows.length) active = (active + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length;
			draw();
		} else if (e.key === "Enter") {
			e.preventDefault();
			if (rows[active]) pick(rows[active]);
		} else if (e.key === "Escape") {
			e.preventDefault();
			close();
		}
	});
	function onOutside(e) { if (!panel.contains(e.target)) close(); }
	doc.addEventListener("mousedown", onOutside, true);

	const r = anchor.getBoundingClientRect();
	const width = 320;
	panel.style.width = `${width}px`;
	panel.style.left = `${Math.max(4, Math.min(r.left, win.innerWidth - width - 4))}px`;
	const below = r.bottom + 6;
	if (below + 280 > win.innerHeight) panel.style.bottom = `${Math.max(4, win.innerHeight - r.top + 6)}px`;
	else panel.style.top = `${below}px`;
	lookup();
	input.focus();
	input.select();
	return close;
}
