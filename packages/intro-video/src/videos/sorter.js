// "Drop it in. It gets done.": a saved agent with a file trigger keeps a made-up bills app up to date. A session
// proposes the agent ("Add Bill sorter?"), the user sets Each run to "Starts by itself" and approves, and bills dropped
// into a folder wake it. The three bills are dropped together and it wakes once: Helenite drops a file trigger while a
// session of that agent runs. Its one question waits in the Inbox, and is answered in the dialog that Open shows.
import { AGENT, DIALOG, DURATION, HALF, beat, question, scenes } from "./shared.js";

/** Little is in these windows, so it is drawn larger than in a full one. */
const TALK = { ...HALF, height: 690, zoom: 2.6 };
const LIST = { ...HALF, height: 660, zoom: 2.7 };

export { DURATION };
export const SCENES = scenes([
	["line", 0, ["Drop it in.", "It gets done."]],
	["helper", 2, ["Ask for a helper. You approve it."]],
	["wake", 5, ["A new file wakes it up."]],
	["ask", 8, ["It only asks when it is not sure."]],
	["done", 11, ["Your app is up to date.", "You did not open it."]],
	["end", 14, []],
]);
/** The poster: the question waiting in the Inbox, beside the app. */
export const POSTER_AT = beat(33.2);

const ASKS = "Is the paint for home or for work?";
const proposal = (each) => ({
	id: "add", kind: "proposal", title: "Add Bill sorter?", text: "Sorts each new bill into Home bills.",
	facts: [["Starts", "A new file in Bills"], ["Runs in", "Home"]], each,
});
const file = (title, fresh) => ({ title, icon: "file-text", ...(fresh ? { status: { text: "New", tone: "accent" } } : {}) });
const FILES = [file("Electricity"), file("Water", true), file("Internet", true), file("Paint", true)];
// The bills, in the order the app gets them.
const BILLS = [
	{ title: "Electricity", meta: "$92", status: { text: "Paid", tone: "success" } },
	{ title: "Water", meta: "$48", status: { text: "New", tone: "accent" } },
	{ title: "Internet", meta: "$60", status: { text: "Due Friday", tone: "warning" } },
	{ title: "Paint", meta: "$32", status: { text: "Home", tone: "accent" } },
	{ title: "Phone", meta: "$25", status: { text: "New", tone: "accent" } },
];
const SUMS = ["1 bill, $92", "2 bills, $140", "3 bills, $200", "4 bills, $232", "5 bills, $257"];
const month = (n) => ({ id: "month", kind: "panel", title: "This month", rows: BILLS.slice(0, n), foot: SUMS[n - 1], pop: ".hel-list-row:last-of-type" });
const run = (text, tone, icon) => ({ id: "runs", kind: "rows", title: "Runs", rows: [{ title: "Started by a new file", icon, iconTone: tone, status: { text, tone } }] });

export const WINDOWS = {
	session: {
		head: "Agent session", size: TALK,
		steps: [
			{ at: beat(8), add: [{ id: "want", kind: "message", side: "end", text: "Sort every bill I drop in" }] },
			{ at: beat(11.75), add: [{ id: "drew", kind: "message", ...AGENT, text: "I drew up a helper for that: Bill sorter. It waits for you to approve it." }] },
		],
		typed: [{ id: "want", at: beat(8.75), for: beat(2.25) }],
	},
	agents: {
		head: "Agents", size: TALK,
		steps: [
			{ at: beat(12.5), head: "Agents: Needs you", add: [proposal("ask")] },
			{ at: beat(15.05), set: { add: { each: "auto" } } },
			{
				at: beat(17.2), head: "Agents", remove: ["add"],
				add: [{ id: "list", kind: "rows", title: "Agents", rows: [{ title: "Bill sorter", icon: "bot", sub: "A new file in Bills starts it", status: { text: "On", tone: "success" } }] }],
			},
		],
	},
	folder: {
		head: "Bills", size: LIST,
		steps: [
			{ at: beat(20), add: [{ id: "files", kind: "rows", title: "Bills", icon: "folder", rows: FILES.slice(0, 1) }] },
			{ at: beat(21.55), set: { files: { rows: FILES, pop: ".hel-list-row:nth-of-type(n+2)" } } },
		],
	},
	runs: {
		head: "Bill sorter", size: LIST,
		steps: [
			{ at: beat(23.5), add: [{ id: "starts", kind: "rows", title: "Starts", rows: [{ title: "A new file in Bills", icon: "file-plus", status: { text: "By itself" } }] }, run("Running", "accent", "play")] },
			{ at: beat(29), set: { runs: run("Waiting for you", "warning", "circle-help") } },
		],
	},
	bills: {
		head: "Home bills", size: LIST,
		steps: [
			{ at: beat(20), add: [{ ...month(1), pop: null }] },
			{ at: beat(25), set: { month: month(2) } },
			{ at: beat(27), set: { month: month(3) } },
			{ at: beat(42), set: { month: month(4) } },
			{ at: beat(49), set: { month: month(5) } },
		],
	},
	inbox: {
		head: "Inbox", size: LIST,
		steps: [
			{ at: beat(32), add: [{ id: "paint", kind: "waiting", group: "Agents", title: "Bill sorter", sub: ASKS }] },
			{ at: beat(39.1), remove: ["paint"], add: [{ id: "none", kind: "empty", text: "Nothing waits for you" }] },
		],
	},
	answer: {
		head: "Bill sorter", size: DIALOG, dialog: true,
		steps: [
			{ at: beat(34.7), add: [question("q", ASKS, ["Home", "Work"], { snooze: true })] },
			{ at: beat(36.55), set: { q: { value: "Home" } } },
		],
	},
};

export const STAGE = [
	{ window: "session", in: beat(8), to: "middle", scale: 1.15, moves: [{ at: beat(12.1), to: "left" }], out: beat(19.75) },
	{ window: "agents", in: beat(12.5), to: "right", slide: true, out: beat(19.75) },
	{ window: "folder", in: beat(20), to: "left", out: beat(23.25) },
	{ window: "runs", in: beat(23.5), to: "left", out: beat(31.75) },
	{ window: "bills", in: beat(20), to: "right", moves: [{ at: beat(40.25), to: "middle" }, { at: beat(43.4), to: "middle", lines: 2 }], out: beat(55.75) },
	{ window: "inbox", in: beat(32), to: "left", out: beat(40) },
	{ window: "answer", in: beat(34.7), to: "over", out: beat(38.9) },
];

export const POINTER = [
	{ window: "agents", from: beat(13.5), moves: [{ at: beat(15), to: ["add", ".hel-segmented button:last-child"], click: true }, { at: beat(17), to: ["add", '[data-action="approve"]'], click: true }], until: beat(17.6) },
	// The press is the drop: the bills land where the pointer lets go.
	{ window: "folder", from: beat(20.5), moves: [{ at: beat(21.5), to: ["files"], click: true }], until: beat(22.4) },
	{ window: "inbox", from: beat(33.3), moves: [{ at: beat(34.5), to: ["paint", '[data-action="open"]'], click: true }], until: beat(34.9) },
	{ window: "answer", from: beat(35.3), moves: [{ at: beat(36.5), to: ["q", '[role="option"]'], click: true }, { at: beat(38.5), to: ["q", '[data-action="submit"]'], click: true }], until: beat(38.9) },
];
