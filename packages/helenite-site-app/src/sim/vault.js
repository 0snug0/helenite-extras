// The vault: the icon rail, the file list and a note.
import { chip, listRow } from "@helenite/ui-kit";
import { BOOKS, IDEAS, STATUSES } from "./data.js";
import { action, el, viewTabs } from "./dom.js";
import { isNote } from "./state.js";

export function drawRail(parent, ctx) {
	const { stage, open } = ctx.screen;
	const items = [
		["files", "folder", "Files", IDEAS.id, isNote(open) || open === "files"],
		["queue", "list-checks", "Work queue", "queue", open === "queue" || open === "ticket"],
		["session", "message-square", "Session", "session", open === "session"],
		...(stage === "built" ? [["app", "book-open", "Reading list", "app", open === "app"]] : []),
	];
	for (const [key, icon, label, to, active] of items) {
		// In a narrow pane the file list is gone, so Files lists the notes in the main area.
		const target = key === "files" && ctx.narrow ? "files" : to;
		action(parent, ctx, `rail-${key}`, { icon, label, variant: "icon", pressed: active, onClick: () => ctx.go({ open: target }) }, key);
	}
}

export function drawFiles(parent, ctx) {
	for (const { id, file } of [IDEAS, ...BOOKS]) {
		const row = listRow(parent, { title: file, icon: "file-text", active: ctx.screen.open === id, onClick: () => ctx.go({ open: id }) });
		row.dataset.key = `file-${id}`;
	}
}

export function drawFileList(parent, ctx) {
	viewTabs(parent, ctx, [["files", "Files"]]);
	drawFiles(el(parent, "div", "hsim-rows"), ctx);
}

export function drawNote(parent, ctx) {
	const { open } = ctx.screen;
	const book = BOOKS.find((b) => b.id === open);
	viewTabs(parent, ctx, [[open, book ? book.file.split("/").pop() : IDEAS.file]]);
	const note = el(parent, "div", "hsim-note");
	if (book) {
		el(note, "h3", "", book.title);
		const status = STATUSES.find((s) => s.value === ctx.statuses[book.id]);
		chip(el(note, "div", ""), status.text, { title: `Status: ${status.text}` });
		el(note, "p", "", book.text);
		return;
	}
	el(note, "h3", "", "Ideas");
	const line = el(note, "p", "", "I keep losing track of what to read next. My book notes are all in ");
	const link = el(line, "a", "internal-link", "Books/");
	link.href = "#";
	link.dataset.key = "books-link";
	link.addEventListener("click", (e) => {
		e.preventDefault();
		ctx.go({ open: ctx.narrow ? "files" : BOOKS[0].id });
	});
	line.append(".");
}
