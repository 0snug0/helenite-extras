// A ticket, as the work queue shows one: a task's ticket with a question to answer, and an initiative's page with its
// tasks and their progress. The real page also shows the initiative's branch and an activity log: the video leaves
// those out, as it is made for people who do not write code.
import { badge, button, card, chip, choiceList, keyValue, listRow, textInput } from "@helenite/ui-kit";
import { condition, progress } from "./board.js";
import { el, icon, itemsOf, keyed, mark } from "./dom.js";

function modal(overlay, item, cls, title) {
	const scrim = el(overlay, "div", "team-scrim");
	keyed(scrim, item.id);
	const box = el(scrim, "div", `team-modal ${cls}`);
	const head = el(box, "div", "team-modal-head");
	el(head, "div", "team-modal-title", title);
	icon(head, "x");
	return box;
}

/** The "Needs your answer" card: what happened, the question, its options, a box for your own words, Send answers. */
function drawAsk(parent, { happened, question, options, pick }) {
	const box = card(parent, { title: "Needs your answer", icon: "message-circle-question", tone: "accent", attention: true });
	box.el.classList.add("team-ask");
	if (happened) {
		el(box.body, "div", "team-label", "What happened");
		el(box.body, "div", "team-ask-text", happened);
	}
	const line = el(box.body, "div", "team-ask-question");
	badge(line, "1");
	el(line, "span", "", question);
	const list = choiceList(box.body, { label: question, indicator: "radio", value: pick ?? undefined, onChange() {}, options });
	for (const row of list.el.querySelectorAll(".hel-choice")) mark(row, `opt-${row.dataset.value}`);
	el(box.body, "div", "team-own is-empty", "Type something");
	el(box.footer, "span", "team-hint", "1–9 pick · Enter submit");
	mark(button(box.footer, { text: "Send answers", icon: "send", variant: "primary", disabled: !pick }).el, "send");
}

/** A task's ticket, asking one thing. */
export function drawQuestion(overlay, item) {
	const box = modal(overlay, item, "is-ticket is-small", "Ticket HOME-24");
	const cols = el(box, "div", "team-modal-cols");
	const left = el(cols, "div", "team-modal-col");
	drawAsk(left, {
		happened: "The budget can be kept two ways.",
		question: "Should the budget be per trip or per day?",
		pick: item.pick,
		options: [{ value: "trip", text: "Per trip", tag: "recommended", detail: "One total, split by category.", key: "1" }, { value: "day", text: "Per day", detail: "A limit for each day of the trip.", key: "2" }],
	});
	const how = card(el(cols, "div", "team-modal-col is-narrow"), { title: "How it runs", compact: true });
	keyValue(how.body, [{ key: "Title", value: "Budget" }, { key: "Initiative", value: "HOME-20 Trips app" }, { key: "Priority", value: "P3" }, { key: "Track", value: "Feature" }]);
}

const TASK_LOOK = {
	queued: { icon: "circle-dot", text: "Queued" },
	blocked: { icon: "circle-dashed", text: "Blocked" },
	run: { icon: "loader", spin: true, tone: "accent", text: "Running" },
	asks: { icon: "circle-help", tone: "warning", text: "Asked you" },
	done: { icon: "circle-check", tone: "success", text: "Done" },
};

/** An initiative's own page: its title, where it is, and its tasks with their progress. */
export function drawInitiative(view, frame) {
	const t = frame.items.find((item) => item.kind === "ticket" && item.init);
	const tasks = itemsOf(frame, "task");
	const top = el(view, "div", "team-page-top");
	el(top, "span", "team-muted", `Ticket ${t.key}`);
	el(top, "span", "team-grow");
	button(top, { variant: "icon", icon: "play", label: "Start now" });
	button(top, { variant: "icon", icon: "ellipsis", label: "More" });
	button(top, { text: "Save", variant: "primary" });
	const cols = el(view, "div", "team-page-cols");
	const left = el(cols, "div", "team-page-col");
	el(left, "div", "team-label", "Title");
	textInput(left, { value: t.title, label: "Title" });
	const where = el(left, "div", "team-card-line");
	condition(where, t.cond);
	badge(where, { backlog: "Backlog", next: "Up next", working: "Working", done: "Done" }[t.lane]);
	el(where, "span", "", t.needs ? "A task asked you" : t.cond.text);

	const box = card(left, { title: "Tasks" });
	const bar = el(box.body, "div", "team-card-line");
	progress(bar, t.init);
	el(bar, "span", "team-grow");
	button(bar, { text: "Add a task", icon: "plus", variant: "primary" });
	const rows = el(box.body, "div", "team-tasks");
	for (const task of tasks) {
		const look = TASK_LOOK[task.state];
		const row = listRow(rows, { title: task.title, icon: look.icon, iconTone: look.tone, spin: Boolean(look.spin), status: { text: look.text, tone: look.tone }, meta: task.age ? `${task.key} · ${task.age}` : task.key });
		keyed(mark(row, task.id), task.id);
	}
	el(left, "div", "team-label", "Description");
	el(left, "div", "", "Day cards with drive times, a packing list and a budget, as drawn in the design.");

	const right = el(cols, "div", "team-page-col is-narrow");
	const how = card(right, { title: "How it runs", compact: true });
	keyValue(how.body, [{ key: "Priority", value: "P3" }, { key: "Track", value: "Default (Feature)" }, { key: "Runs on", value: "Auto (the worker agent decides)" }]);
	const lives = card(right, { title: "Where it lives", compact: true });
	keyValue(lives.body, [{ key: "Added by", value: "An agent session" }, { key: "Design", value: "Designs/Trips" }]);
}
