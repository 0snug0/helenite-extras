// Small DOM helpers over the design system's parts, shared by the simulator's drawing functions.
import { button, tabs } from "@helenite/ui-kit";

export function el(parent, tag, cls, text) {
	const node = parent.ownerDocument.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
}

/** Marks a control: `key` keeps focus on it across redraws, and it is outlined when it is the one to click next. */
export function mark(node, ctx, key, next = key) {
	node.dataset.key = key;
	if (next && ctx.next === next) node.classList.add("hsim-next");
	return node;
}

export function action(parent, ctx, key, options, next) {
	const b = button(parent, options);
	mark(b.el, ctx, key, next);
	if (options.variant === "icon") b.el.title = options.label;
	return b;
}

/** The tabs over the main area: `items` are `[open, text]`. */
export function viewTabs(parent, ctx, items) {
	const strip = tabs(parent, {
		tabs: items.map(([id, text]) => ({ id, text })),
		value: ctx.screen.open,
		onSelect: (open) => ctx.go({ open }),
	});
	strip.el.querySelectorAll(".hel-tab").forEach((b, i) => { b.dataset.key = `tab-${items[i][0]}`; });
	return strip;
}
