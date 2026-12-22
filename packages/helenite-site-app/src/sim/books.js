// The reading list in its three designs: the built app, and (inert, small) the previews the agent offers.
import { board, dropdown, emptyState, listGroup, listRow, mediaCard, mediaGrid, rating } from "@helenite/ui-kit";
import { BOOKS, STATUSES } from "./data.js";
import { el } from "./dom.js";

/** The books a screen lists: "Show only unread" leaves out the finished ones. */
export const listed = (statuses, more = []) => BOOKS.filter((b) => !more.includes("unread") || statuses[b.id] !== "done");

/** The status picker of one book, or its status in words in a preview. */
function status(parent, book, o) {
	const value = o.statuses[book.id];
	if (!o.onStatus) return;
	const picker = dropdown(parent, { options: STATUSES, value, compact: true, label: `Status of ${book.title}`, onChange: (v) => o.onStatus(book.id, v) });
	picker.el.dataset.key = `status-${book.id}`;
}

const stars = (parent, book, o) => { if (o.more.includes("rating")) rating(parent, { value: book.rating }); };

/** A book as a list row. Its stars and status sit in the row, or in a narrow pane on a line under it (the title stays whole). */
function bookRow(parent, book, o) {
	const row = listRow(parent, { title: book.title, icon: "book-open" });
	if (o.preview) return;
	const into = o.narrow ? el(parent, "div", "hsim-meta") : row;
	stars(into, book, o);
	status(into, book, o);
}

const DRAW = {
	list(parent, books, o) {
		const rows = el(parent, "div", "hsim-rows");
		for (const book of books) bookRow(rows, book, o);
	},
	shelf(parent, books, o) {
		const grid = mediaGrid(parent, { minWidth: o.preview ? 48 : o.narrow ? 90 : 130 });
		for (const book of books) {
			// With no cover picture the art shows the title itself.
			const card = mediaCard(grid, { art: { title: book.title } });
			stars(card.body, book, o);
			status(card.footer, book, o);
		}
	},
	board(parent, books, o) {
		const inLane = (lane) => books.filter((b) => o.statuses[b.id] === lane);
		if (o.narrow && !o.preview) {
			const list = el(parent, "div", "hsim-rows");
			for (const lane of STATUSES) {
				const group = listGroup(list, { title: lane.text, count: inLane(lane.value).length });
				for (const book of inLane(lane.value)) bookRow(group.body, book, o);
			}
			return;
		}
		const lanes = board(el(parent, "div", "hsim-board"), { label: "Reading list" });
		for (const spec of STATUSES) {
			const lane = lanes.lane({ id: spec.value, label: spec.text, title: spec.text });
			for (const book of inLane(spec.value)) {
				const card = lane.card({ id: book.id, draggable: false });
				card.content.textContent = book.title;
				stars(card.meta, book, o);
				status(card.meta, book, o);
			}
		}
	},
};

/** `o`: `{ statuses, more, narrow, preview, onStatus }`. */
export function drawBooks(parent, design, o) {
	const books = listed(o.statuses, o.more);
	if (!books.length) return void emptyState(parent, "Every book is read.");
	DRAW[design](parent, books, { more: [], ...o });
}
