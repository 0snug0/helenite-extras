// The work queue's board: its header (Start, Pause and Stop, the project switch, New ticket last on the right), the
// machine line, and the four lanes with their cards. Each card shows what the app's card shows: priority, condition,
// id, the strip of its track's stages, its age, and for an initiative its tasks' progress.
import { badge, board, button, chip, countBadge, segmented } from "@helenite/ui-kit";
import { el, icon, itemsOf, keyed, mark, spinner } from "./dom.js";

function ring(parent, label, percent) {
	const box = el(parent, "span", "team-ring");
	const turn = el(box, "span", "team-ring-dial");
	turn.style.setProperty("--team-ring", `${percent}%`);
	el(box, "span", "", `${label} ${percent}%`);
}

function drawHeader(view, frame) {
	const stage = frame.stage;
	const bar = el(view, "div", "team-bar");
	const inbox = button(bar, { variant: "icon", icon: "inbox", label: "Needs you" });
	if (stage.waiting) countBadge(inbox.el, stage.waiting, { tone: "danger", overlay: true, label: "waiting" });
	segmented(bar, { ariaLabel: "Queue", value: "play", onChange() {}, options: [{ value: "play", text: "Start queue", icon: "play" }, { value: "pause", text: "Pause queue", icon: "pause" }, { value: "stop", text: "Stop queue", icon: "square" }] }).el.classList.add("team-queue-control");
	segmented(bar, { ariaLabel: "Projects", value: "this", onChange() {}, options: [{ value: "this", text: "This project" }, { value: "all", text: "All projects" }] });
	el(bar, "span", "team-grow");
	button(bar, { variant: "icon", icon: "sparkles", label: "Review queue" });
	button(bar, { variant: "icon", icon: "flask-conical", label: "Test settings" });
	button(bar, { variant: "icon", icon: "settings", label: "Queue settings" });
	mark(button(bar, { variant: "primary", icon: "plus", label: "New ticket" }).el, "new");

	const machine = el(view, "div", "team-machine");
	el(machine, "span", "team-live");
	ring(machine, "CPU", 17 + stage.running * 9);
	ring(machine, "Memory", 26 + stage.running * 6);
	const slots = el(machine, "span", "team-slots");
	icon(slots, "play");
	el(slots, "span", "", String(stage.running));
	el(machine, "span", "team-grow");
	button(machine, { variant: "icon", icon: "ban", label: "Show dropped" });
	button(machine, { variant: "icon", icon: "archive", label: "Show archived" });
	button(machine, { variant: "icon", icon: "sliders-horizontal", label: "Configure board" });
	segmented(machine, { ariaLabel: "Layout", value: "board", onChange() {}, options: [{ value: "board", text: "Board", icon: "kanban" }, { value: "list", text: "List", icon: "list" }] });
}

/** The strip of a track's stages: its current stage's name, then a dot per stage. */
export function strip(parent, { name, at, of }) {
	const box = el(parent, "span", "team-strip");
	el(box, "span", "", name);
	const dots = el(box, "span", "team-strip-dots");
	for (let i = 1; i <= of; i++) el(dots, "span", `team-strip-dot${i < at || at > of ? " is-done" : i === at ? " is-current" : ""}`);
	return box;
}

/** One dot per task, then "done / total". */
export function progress(parent, { done, total }) {
	const box = el(parent, "span", "team-strip");
	const dots = el(box, "span", "team-strip-dots is-tasks");
	for (let i = 1; i <= total; i++) el(dots, "span", `team-strip-dot${i <= done ? " is-ok" : ""}`);
	badge(box, `${done} / ${total}`, done === total ? "success" : "default");
	return box;
}

export function condition(parent, cond) {
	const node = cond.spin ? spinner(parent, cond.icon, "team-icon team-cond") : icon(parent, cond.icon, "team-icon team-cond");
	if (cond.tone) node.classList.add(`is-${cond.tone}`);
	return node;
}

function drawCard(lane, t) {
	const card = lane.card({ id: t.id });
	keyed(mark(card.el, t.id), t.id);
	card.el.classList.add("team-card");
	if (t.needs) card.el.classList.add("is-needs");
	const head = el(card.content, "div", "team-card-head");
	if (t.pri !== undefined) {
		const gutter = el(head, "div", "team-card-gutter");
		badge(gutter, `P${t.pri}`).classList.add("team-pri");
		condition(gutter, t.cond);
	}
	el(head, "div", "team-card-title", t.title);
	const meta = el(card.meta, "div", "team-card-line");
	if (t.needs) chip(meta, "Needs you", { tone: "warning", icon: "bell-ring" });
	if (t.init) chip(meta, "Initiative", { icon: "layers" });
	el(meta, "span", "team-card-key", t.key);
	if (t.pr) chip(meta, t.pr, { icon: "git-pull-request" });
	const status = el(card.meta, "div", "team-card-line");
	if (t.init) progress(status, t.init);
	else if (t.strip) strip(status, t.strip);
	el(status, "span", "team-card-cond", t.cond.text);
	const age = el(status, "span", "team-age");
	icon(age, "clock");
	el(age, "span", "", t.age);
	button(card.footer, { variant: "icon", icon: "ellipsis", label: "More" });
	if (t.lane === "done") button(card.footer, { text: "Archive" });
}

/** The board screen. `lanes` is the demo's list of `{ id, title }`. */
export function drawBoard(view, frame, lanes) {
	drawHeader(view, frame);
	const tickets = itemsOf(frame, "ticket");
	const drawn = board(view, { label: "Work queue" });
	drawn.el.classList.add("team-board");
	for (const spec of lanes) {
		const lane = drawn.lane({ id: spec.id, label: spec.title, title: spec.title });
		const mine = tickets.filter((t) => t.lane === spec.id);
		// Done starts sorted by "Recently finished": the latest on top.
		if (spec.id === "done") mine.sort((a, b) => (b.finished ?? 0) - (a.finished ?? 0));
		badge(lane.head, String(mine.length));
		const asking = mine.filter((t) => t.needs).length;
		if (asking) chip(lane.head, `${asking} needs you`, { tone: "warning" });
		if (spec.id === "working" && mine.length) el(lane.head, "span", "team-live is-working");
		if (!mine.length) el(lane.list, "div", "team-empty", "No tickets");
		for (const t of mine) drawCard(lane, t);
	}
}
