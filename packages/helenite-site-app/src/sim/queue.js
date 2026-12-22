// The work queue (a board, or grouped lists in a narrow pane) and the ticket that is already filled in.
import { board, chip, field, listGroup, listRow, textInput } from "@helenite/ui-kit";
import { TICKET } from "./data.js";
import { action, el, viewTabs } from "./dom.js";

const LANES = [{ id: "next", title: "Up next" }, { id: "doing", title: "Doing" }, { id: "done", title: "Done" }];

/** Where the ticket is and what its chip says, or null before it is started. */
function ticketOf({ stage, design }) {
	if (stage === "built") return { lane: "done", status: { text: "Merged", tone: "success", icon: "git-merge" } };
	if (stage !== "asked") return null;
	return { lane: "doing", status: design ? { text: "Working", tone: "accent", icon: "loader-circle" } : { text: "Needs you", tone: "warning", icon: "circle-help" } };
}

export function drawQueue(parent, ctx) {
	viewTabs(parent, ctx, [["queue", "Work queue"]]);
	const ticket = ticketOf(ctx.screen);
	if (!ticket) {
		const head = el(parent, "div", "hsim-actions");
		action(head, ctx, "new", { icon: "plus", label: "New ticket", variant: "icon", onClick: () => ctx.go({ open: "ticket" }) });
	}
	const open = () => ctx.go({ open: "session" });
	const inLane = (id) => (ticket?.lane === id ? [ticket] : []);
	if (ctx.narrow) {
		const list = el(parent, "div", "hsim-rows");
		for (const lane of LANES) {
			const group = listGroup(list, { title: lane.title, count: inLane(lane.id).length });
			for (const t of inLane(lane.id)) listRow(group.body, { title: TICKET.title, icon: t.status.icon, iconTone: t.status.tone, status: t.status, onClick: open }).dataset.key = "ticket";
		}
		return;
	}
	const lanes = board(el(parent, "div", "hsim-board"), { label: "Work queue" });
	for (const spec of LANES) {
		const lane = lanes.lane({ id: spec.id, label: spec.title, title: spec.title });
		for (const t of inLane(spec.id)) {
			const card = lane.card({ id: "ticket", title: TICKET.title, onOpen: open, draggable: false });
			card.content.textContent = TICKET.title;
			chip(card.meta, t.status.text, { tone: t.status.tone, icon: t.status.icon });
		}
	}
}

export function drawTicket(parent, ctx) {
	viewTabs(parent, ctx, [["queue", "Work queue"], ["ticket", "New ticket"]]);
	const title = textInput(field(parent, { label: "Title", fill: true }).control, { value: TICKET.title });
	const want = textInput(field(parent, { label: "What you want", fill: true }).control, { value: TICKET.want, multiline: true, rows: 3 });
	title.readOnly = want.readOnly = true;
	const row = el(parent, "div", "hsim-actions");
	action(row, ctx, "start", { icon: "play", label: "Start", variant: "primary", onClick: () => ctx.go({ stage: "asked", open: "session" }) }).el.title = "Start";
}
