// Small helpers for the stage's drawing: an element, an icon, and the marks the pointer and the motion look for.
import { renderIcon } from "@helenite/ui-kit";

export const el = (parent, tag, cls, text) => {
	const node = parent.ownerDocument.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};

/** A Lucide icon in a span. */
export const icon = (parent, name, cls = "team-icon") => {
	const node = el(parent, "span", cls);
	node.setAttribute("aria-hidden", "true");
	renderIcon(node, name);
	return node;
};

/** Names an element for the pointer (`stage.pointer`) and the camera (`stage.zoom`). */
export const mark = (node, name) => {
	node.dataset.p = name;
	return node;
};

/** Gives an element a key, so the stage can move it from where the frame before left it. */
export const keyed = (node, key) => {
	node.dataset.k = key;
	return node;
};

/** An icon that turns. It is drawn again at each step, so its turn starts from the clock, not from zero. */
export const spinner = (parent, name = "loader-circle", cls = "team-icon") => {
	const node = icon(parent, name, `${cls} team-spin`);
	const now = typeof performance === "object" ? performance.now() : 0;
	node.style.animationDelay = `-${Math.round(now % 1200)}ms`;
	return node;
};

export const itemsOf = (frame, kind) => frame.items.filter((item) => item.kind === kind);
export const itemOf = (frame, kind) => frame.items.find((item) => item.kind === kind);
