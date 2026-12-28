// The item kinds of the "agents in your apps" videos (src/videos/), drawn from design-system parts as Helenite draws
// them: an app's card, the answer card, a waiting question's row, an agent's proposal and an empty list.
import { button, card, choiceList, emptyState, field, keyValue, listGroup, listRow, renderIcon, segmented, statusText, toolbar } from "@helenite/ui-kit";
import treasure from "./videos/treasure.svg";

const el = (parent, cls, text) => {
	const node = parent.ownerDocument.createElement("div");
	node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};
const nothing = () => {};
/** The made-up pictures, by name. */
const PICTURES = { treasure };

export const MORE = {
	/**
	 * A card of a made-up app: `actions` are its icon buttons, `picture` a square picture beside `text`, `muted` a faint
	 * line, `rows` list rows, `ask` a question with one button (`{ text, button }`) and `foot` a line under it all.
	 */
	panel(parent, item) {
		const box = card(parent, { title: item.title, ...(item.icon ? { icon: item.icon } : {}), compact: true });
		for (const { icon, label, busy } of item.actions ?? []) {
			const made = button(box.head, { icon: busy ? "loader-circle" : icon, label });
			made.el.dataset.action = icon;
		}
		if (item.text || item.picture) {
			const words = el(box.body, "intro-card-words");
			if (item.picture) el(words, "intro-picture").innerHTML = PICTURES[item.picture];
			if (item.text) el(words, "intro-card-text", item.text);
		}
		if (item.muted) statusText(el(box.body, "intro-card-line"), item.muted);
		for (const row of item.rows ?? []) listRow(box.body, row);
		if (item.ask) {
			const ask = el(box.body, "intro-card-ask");
			renderIcon(el(ask, "intro-card-ask-icon"), "message-circle-question");
			el(ask, "intro-card-text", item.ask.text);
			button(ask, { text: item.ask.button, variant: "primary" }).el.dataset.action = "answer";
		}
		if (item.foot) statusText(box.footer, item.foot);
		return box.el;
	},
	/**
	 * Helenite's answer card: the question, its options and Submit. `value` is the picked option, `snooze` adds the
	 * dialog's Snooze, and `answered` folds it to the one line an answered card leaves.
	 */
	ask(parent, item) {
		if (item.answered) {
			const done = card(parent, { compact: true, tone: "muted" });
			const line = el(done.body, "intro-answered");
			statusText(line, "✓", "success");
			el(line, "intro-card-text", `Answered: ${item.answered}`);
			return done.el;
		}
		const box = card(parent, { title: "Claude has a question", icon: "message-circle-question", tone: "accent", attention: true, compact: true });
		el(box.body, "intro-card-text", item.text);
		choiceList(box.body, { label: item.text, indicator: "radio", options: item.options.map((text) => ({ value: text, text })), ...(item.value ? { value: item.value } : {}), onChange: nothing });
		const bar = toolbar(box.footer, { label: "Your answer" });
		if (item.snooze) button(bar, { text: "Snooze" });
		button(bar, { text: "Submit", variant: "primary" }).el.dataset.action = "submit";
		return box.el;
	},
	/** A question that waits, as the Inbox lists it: a dot, who asks, what (`sub`), and Open. `group` puts it under a heading. */
	waiting(parent, item) {
		const host = item.group ? listGroup(parent, { title: item.group, count: 1 }).body : parent;
		const row = listRow(host, {
			title: item.title, ...(item.sub ? { sub: item.sub } : {}), dot: { tone: "accent", label: "Asks you" },
			actions: [{ icon: "arrow-up-right", label: "Open", onClick: nothing, id: "open" }],
		});
		row.classList.add("intro-waiting");
		return item.group ? host.parentElement : row;
	},
	/** An agent a session proposed, as its page under Needs you shows it. `each` is "ask" or "auto". */
	proposal(parent, item) {
		const box = card(parent, { title: item.title, icon: "bot", compact: true });
		el(box.body, "intro-card-text", item.text);
		keyValue(box.body, item.facts.map(([key, value]) => ({ key, value })));
		segmented(field(box.body, { label: "Each run" }).control, { options: [{ value: "ask", text: "Asks me first" }, { value: "auto", text: "Starts by itself" }], value: item.each, onChange: nothing });
		const bar = toolbar(box.footer, { label: "Your answer" });
		button(bar, { text: "Approve", variant: "primary" }).el.dataset.action = "approve";
		button(bar, { text: "Edit first" });
		button(bar, { text: "Dismiss" });
		return box.el;
	},
	empty: (parent, item) => emptyState(parent, item.text),
	/** Lists side by side, as a panel with one column per agent: `columns` are lists of items, each drawn by its kind. */
	columns(parent, item) {
		const grid = el(parent, "intro-columns");
		for (const items of item.columns) {
			const column = el(grid, "intro-column");
			for (const one of items) MORE[one.kind](column, one).dataset.item = one.id;
		}
		return grid;
	},
	/** Rows under a title: files in a folder, agents and their state. Each row is a list row's options. */
	rows(parent, item) {
		const box = card(parent, { title: item.title, ...(item.icon ? { icon: item.icon } : {}), compact: true });
		for (const row of item.rows) listRow(box.body, row);
		return box.el;
	},
};
