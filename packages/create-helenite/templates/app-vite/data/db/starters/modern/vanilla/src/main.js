// Every app must work with the tab's Back and Forward buttons: pick the screen with watchRoute and go (from ./helenite),
// as soon as there is more than one.
import "./style.css";
import { add, list } from "./data/items.js";
import { dayLabel } from "./dates.js";
import { defineApp } from "./helenite/index.js";
import { watchData } from "./helenite/watch-data.js";
import { Badge, Button, Card, EmptyState, h, Icon, Input, List, ListItem, Muted, Row, Stack, Title } from "./ds/index.js";

const failed = (what, error) => Card([Badge("Error", { tone: "danger" }), ` ${what}: ${String(error.message ?? error)}`]);

export default defineApp((root, { api }) => {
	const line = h("div", { hidden: true });
	const body = h("div");
	const plus = Button(Icon("plus"), { variant: "primary", size: "icon", "aria-label": "Add", "aria-expanded": "false", onClick: () => (line.hidden ? open() : close()) });
	const app = h("div", { class: "app" }, Stack([Row([Title({{nameJs}}), plus], { between: true, nowrap: true }), line, body]));
	root.appendChild(app);

	function close() { line.replaceChildren(); line.hidden = true; plus.setAttribute("aria-expanded", "false"); }
	/** The line under the title: Enter saves it, Esc closes it. */
	function open() {
		const title = Input({ placeholder: "Title", "aria-label": "Title" });
		const save = Button(Icon("check"), { type: "submit", size: "icon", "aria-label": "Save" });
		const problem = h("div");
		const onSubmit = async (e) => {
			e.preventDefault();
			if (!title.value.trim() || save.disabled) return;
			save.disabled = true;
			try { await add(api.db, title.value.trim()); close(); }
			catch (error) { problem.replaceChildren(failed("Could not save it", error)); save.disabled = false; }
		};
		line.replaceChildren(h("form", { onSubmit, onKeyDown: (e) => { if (e.key === "Escape") close(); } }, Row([title, save], { nowrap: true }), problem));
		line.hidden = false;
		plus.setAttribute("aria-expanded", "true");
		title.focus();
	}

	const stop = watchData(api.db, list, ({ data: items = [], loading, error }) => {
		const parts = [];
		if (error) parts.push(failed("Could not read the list", error));
		if (items.length) parts.push(List(items.map((item) => ListItem(item.title, { meta: dayLabel(item.created_at) }))));
		else if (loading) parts.push(Muted("Loading…"));
		else if (!error) parts.push(EmptyState("Nothing here yet", "Press + to add the first one."));
		body.replaceChildren(Stack(parts));
	});
	return () => { stop(); app.remove(); };
});
