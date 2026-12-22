// The panel kinds drawBody takes beside its own (scene.js): a widget in the note (Medium: a card with its check list)
// and a side panel holding the same widget at Small (one line), both drawn with design-system parts.
import { button, card, checkList, listRow } from "@helenite/ui-kit";

const el = (parent, cls, text) => {
	const node = parent.ownerDocument.createElement("div");
	node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};

export const PANEL_KINDS = {
	/** `{ title, options: [{ id, text }], done: [id] }` */
	widget(parent, item) {
		const box = card(parent, { title: item.title, compact: true });
		checkList(box.body, { label: item.title, options: item.options.map((o) => ({ value: o.id, text: o.text })), value: item.done });
		return box.el;
	},
	/**
	 * `{ title, text, note, clicked }` is a widget at Small; `{ title, rows, button }` is a view of its own, such as a
	 * plugin's, and `{ title, options, done, button }` one with a check list. The column stays where a narrow window drops the rail (demos-panels.css).
	 */
	sidepanel(parent, item) {
		const side = el(parent, "product-demo-side");
		if (item.rows || item.options) {
			el(side, "product-demo-side-head", item.title);
			if (item.rows) {
				const list = el(side, "product-demo-side-rows");
				for (const row of item.rows) listRow(list, { icon: "file-text", ...row });
			} else checkList(side, { label: item.title, options: item.options.map((o) => ({ value: o.id, text: o.text })), value: item.done });
			if (item.button) button(el(side, "product-demo-choices"), { text: item.button, variant: "primary" });
			return side;
		}
		const box = card(side, { title: item.title, compact: true });
		box.el.classList.add("product-demo-ring");
		if (item.clicked) box.el.classList.add("is-clicked");
		box.body.textContent = item.text;
		if (item.note) el(side, "product-demo-side-note", item.note);
		return side;
	},
};
