// Every app must work with the tab's Back and Forward buttons: pick the screen with watchRoute and go (from ./helenite),
// as soon as there is more than one.
import "./style.css";
import "./list.css";
import { add, list } from "./data/items.js";
import { dayLabel } from "./dates.js";
import { defineApp } from "./helenite/index.js";
import { watchData } from "./helenite/watch-data.js";

export default defineApp((root, { api }) => {
	const doc = root.ownerDocument;
	const make = (tag, props, ...children) => { const el = Object.assign(doc.createElement(tag), props); el.append(...children); return el; };
	/** An icon button: a Lucide icon from its path, and what it does as the label. */
	const iconButton = (label, d, props) => {
		const button = make("button", { type: "button", ...props });
		button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}" /></svg>`;
		button.setAttribute("aria-label", label);
		return button;
	};
	const line = make("div", { hidden: true });
	const body = make("div");
	const plus = iconButton("Add", "M5 12h14M12 5v14", { className: "primary", onclick: () => (line.hidden ? open() : close()) });
	const app = make("div", { className: "app" }, make("div", { className: "app-line is-between" }, make("h1", { textContent: {{nameJs}} }), plus), line, body);
	root.appendChild(app);

	function close() { line.replaceChildren(); line.hidden = true; }
	/** The line under the title: Enter saves it, Esc closes it. */
	function open() {
		const title = make("input", { type: "text", placeholder: "Title" });
		title.setAttribute("aria-label", "Title");
		const save = iconButton("Save", "M20 6 9 17l-5-5", { type: "submit" });
		const problem = make("p", { hidden: true });
		const form = make("form", {}, make("div", { className: "app-line" }, title, save), problem);
		form.addEventListener("submit", async (e) => {
			e.preventDefault();
			if (!title.value.trim() || save.disabled) return;
			save.disabled = true;
			try { await add(api.db, title.value.trim()); close(); }
			catch (error) { problem.textContent = `Could not save it: ${String(error.message ?? error)}`; problem.hidden = false; save.disabled = false; }
		});
		form.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
		line.replaceChildren(form);
		line.hidden = false;
		title.focus();
	}

	const row = (item) => make("li", { className: "app-line is-between" }, make("span", { className: "app-text", textContent: item.title }), make("span", { className: "muted", textContent: dayLabel(item.created_at) }));
	const stop = watchData(api.db, list, ({ data: items = [], loading, error }) => {
		const text = error ? `Could not read the list: ${String(error.message ?? error)}` : loading ? "Loading…" : "Nothing here yet. Press + to add the first one.";
		body.replaceChildren(...(error || !items.length ? [make("p", { className: error ? "" : "muted", textContent: text })] : []), ...(items.length ? [make("ul", { className: "app-list" }, ...items.map(row))] : []));
	});
	return () => { stop(); app.remove(); };
});
