// Draws a demo's frame (frame.js) with the design system's parts, so a demo looks like the app in any theme. One
// function per item kind; an item the current step added or changed gets `product-demo-in`, which the stylesheet
// animates. The whole frame is drawn again at each step: a frame is a handful of elements.
import { board, button, card, chat, checkList, chip, codeBlock, listGroup, listRow, renderIcon } from "@helenite/ui-kit";

const el = (parent, tag, cls, text) => {
	const node = parent.ownerDocument.createElement(tag);
	node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};

/** The side column: a title and the names under it, the open one marked. */
export function drawRail(parent, rail) {
	parent.replaceChildren();
	if (rail.title) el(parent, "div", "product-demo-rail-title", rail.title);
	for (const name of rail.items) el(parent, "div", `product-demo-rail-item${name === rail.active ? " is-active" : ""}`, name);
}

const KINDS = {
	heading: (parent, item) => el(parent, "div", "product-demo-heading", item.text),
	text(parent, item) {
		const line = el(parent, "div", "product-demo-text", item.text);
		if (item.link) el(line, "span", "product-demo-link", item.link);
		if (item.after) line.append(item.after);
		return line;
	},
	checks(parent, item) {
		return checkList(parent, { label: item.label, options: item.options.map((o) => ({ value: o.id, text: o.text })), value: item.done }).el;
	},
	button(parent, item) {
		const row = el(parent, "div", "product-demo-choices");
		button(row, { text: item.text, variant: "primary" });
		return row;
	},
	chips(parent, item) {
		const row = el(parent, "div", "product-demo-chips");
		// A plain name is a tag; `{ text, tone }` is a fact, with no icon.
		for (const c of item.items) typeof c === "string" ? chip(row, c, { icon: "hash" }) : chip(row, c.text, { tone: c.tone });
		return row;
	},
	question(parent, item) {
		const box = card(parent, { title: item.title, icon: "circle-help", tone: "accent", attention: true, compact: true });
		const row = el(box.body, "div", "product-demo-choices");
		item.options.forEach((text, n) => button(row, { text, variant: n === 0 ? "primary" : "default" }));
		return box.el;
	},
	code: (parent, item) => codeBlock(parent, item.text, { title: item.title }).parentElement,
	app(parent, item) {
		const box = card(parent, { title: item.title, icon: item.icon, compact: true });
		for (const row of item.rows) listRow(box.body, { icon: "file-text", ...row });
		return box.el;
	},
};

/** A message or a system line, in the chat that the lines just above it are in. */
function drawChat(talk, item) {
	if (item.kind === "system") return talk.system(item.text, { icon: item.icon });
	const message = talk.message({ side: item.side, author: item.author, icon: item.icon, grouped: item.grouped });
	el(message.body, "span", "product-demo-said", item.text);
	return message.el;
}

/** Under this width a lane is too thin for a card and its chip, and the queue is drawn as a list. */
const BOARD_MIN = 430;
/** Whether the window `parent` is too narrow for a board. One that has not been laid out (width 0) is taken as wide. */
export const isNarrow = (parent) => parent.clientWidth > 0 && parent.clientWidth < BOARD_MIN;

/**
 * The queue: its lanes, and in each the frame's tickets that are in it. A board where there is room, and in a narrow
 * window a list grouped by lane, as the app does. Returns the tickets' elements by id.
 */
function drawQueue(parent, item, tickets) {
	const cards = new Map();
	const inLane = (lane) => tickets.filter((t) => t.lane === lane.id);
	if (isNarrow(parent)) {
		const list = el(parent, "div", "product-demo-queue");
		for (const lane of item.lanes) {
			const group = listGroup(list, { title: lane.title, count: inLane(lane).length });
			group.el.dataset.lane = lane.id;
			for (const ticket of inLane(lane)) cards.set(ticket.id, listRow(group.body, { title: ticket.title, icon: ticket.chip?.icon ?? "circle-dashed", iconTone: ticket.chip?.tone, ...(ticket.chip ? { status: ticket.chip } : {}) }));
		}
		return { el: list, cards };
	}
	const lanes = board(parent, { label: item.label });
	// Every lane fits the window (demos.css), however many the demo has.
	lanes.el.style.setProperty("--product-demo-lanes", String(item.lanes.length));
	for (const spec of item.lanes) {
		const lane = lanes.lane({ id: spec.id, label: spec.title, title: spec.title });
		for (const ticket of inLane(spec)) {
			const drawn = lane.card({ id: ticket.id, tone: ticket.tone });
			drawn.content.textContent = ticket.title;
			if (ticket.chip) chip(drawn.meta, ticket.chip.text, { tone: ticket.chip.tone, icon: ticket.chip.icon });
			cards.set(ticket.id, drawn.el);
		}
	}
	return { el: lanes.el, cards };
}

/** The window's main part: the head line, then the frame's items in order. `kinds` adds item kinds of the caller's own. */
export function drawBody(parent, frame, kinds = {}) {
	parent.replaceChildren();
	if (frame.head) {
		const head = el(parent, "div", "product-demo-head");
		renderIcon(el(head, "span", "product-demo-head-icon"), /\.md\b/.test(frame.head) ? "file-text" : "layout-grid");
		el(head, "span", "product-demo-head-text", frame.head);
	}
	const tickets = frame.items.filter((item) => item.kind === "ticket");
	const enter = (node, id) => { if (node && frame.fresh.has(id)) node.classList.add("product-demo-in"); };
	let talk = null;
	for (const item of frame.items) {
		if (item.kind === "ticket") continue;
		const spoken = item.kind === "message" || item.kind === "system";
		if (!spoken) talk = null;
		let node;
		if (spoken) node = drawChat((talk ??= chat(parent)), item);
		else if (item.kind === "board") {
			const drawn = drawQueue(parent, item, tickets);
			node = drawn.el;
			for (const [id, cardEl] of drawn.cards) {
				cardEl.dataset.ticket = id;
				enter(cardEl, id);
			}
		} else node = (kinds[item.kind] ?? KINDS[item.kind])?.(parent, item);
		if (!node) continue;
		node.dataset.item = item.id;
		if (item.typing) (node.querySelector(".product-demo-said") ?? node).classList.add("product-demo-typing");
		// A side panel slides in once: a tick in it must not fade the whole column again.
		if (item.kind !== "sidepanel" || frame.added.has(item.id)) enter(node, item.id);
	}
	// The newest line stays in view when a frame is taller than the window.
	parent.scrollTop = parent.scrollHeight;
}
