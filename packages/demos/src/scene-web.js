// The web export's item kinds: the site as a tab in Helenite (`site`) and the same page in a browser (`browser`). A page
// is `{ title, text, button }`. The tab's button is the app's primary one, so the accent colours it; the browser's is
// plain, because an exported site keeps its own look.
import { button, card } from "@helenite/ui-kit";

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

export const WEB_KINDS = {
	/** `{ tab, page }` */
	site(parent, item) {
		const box = card(parent, { title: item.tab, compact: true });
		box.el.classList.add("product-demo-site");
		drawPage(box.body, item.page, "primary");
		return box.el;
	},
	/** `{ url, page }` */
	browser(parent, item) {
		const frame = el(parent, "product-demo-browser");
		el(frame, "product-demo-url", item.url);
		drawPage(el(frame, "product-demo-browser-page"), item.page, "default");
		return frame;
	},
};
