// The web and phone item kinds: the site as a tab in Helenite (`site`), the same page in a browser (`browser`) and the app
// on a phone (`phone`). A page is `{ title, text, button }`. The tab's button is the app's primary one, so the accent colours it; the browser's is
// plain, because an exported site keeps its own look.
import { button, card, checkList, chip, listRow } from "@helenite/ui-kit";

const el = (parent, cls, text) => {
	const node = parent.ownerDocument.createElement("div");
	node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};

function drawPage(parent, page, variant) {
	el(parent, "product-demo-page-title", page.title);
	el(parent, "product-demo-page-text", page.text);
	button(el(parent, "product-demo-choices"), { text: page.button, variant });
}

/** A card with a check list: `{ title, options: [{ id, text }], done: [id] }`. */
function drawList(parent, list) {
	const box = card(parent, { title: list.title, compact: true });
	checkList(box.body, { label: list.title, options: list.options.map((o) => ({ value: o.id, text: o.text })), value: list.done });
}

export const WEB_KINDS = {
	/** `{ tab, page }` */
	site(parent, item) {
		const box = card(parent, { title: item.tab, compact: true });
		box.el.classList.add("product-demo-site");
		drawPage(box.body, item.page, "primary");
		return box.el;
	},
	/** `{ url }` and one of `page`, `list` (a check list card) or `chip` (a line of news). Beside a list, `bills` (`{ title, rows }`) is a card of rows. */
	browser(parent, item) {
		const frame = el(parent, "product-demo-browser");
		el(frame, "product-demo-url", item.url);
		const body = el(frame, "product-demo-browser-page");
		if (item.list) {
			drawList(body, item.list);
			if (item.bills) {
				const box = card(body, { title: item.bills.title, compact: true });
				for (const row of item.bills.rows) listRow(box.body, row);
			}
		}
		else if (item.chip) chip(body, item.chip, { tone: "accent" });
		else drawPage(body, item.page, "default");
		return frame;
	},
	/** `{ title, options, done, note, button }`: the app in a phone's outline, a line under the list and a button. */
	phone(parent, item) {
		const frame = el(parent, "product-demo-phone");
		drawList(frame, item);
		if (item.note) el(frame, "product-demo-phone-note", item.note);
		if (item.button) button(el(frame, "product-demo-choices"), { text: item.button, variant: "primary" });
		return frame;
	},
};
