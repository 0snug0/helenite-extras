// "Make Helenite work your way": a session builds a made-up plugin, Front desk, whose panel has a column for each
// agent: the inbox cut to that agent's questions, the answer card under each row (`inbox.mount` with a filter and
// `answer: "inline"`). Two saved agents ask;
// both are answered in the panel, each with a pick and Submit, beside a note that is still being written.
import { AGENT, DURATION, WIDE, beat, question, scenes } from "./shared.js";

export { DURATION };
export const SCENES = scenes([
	["line", 0, ["Make Helenite", "work your way"]],
	["tool", 2, ["Ask for a tool of your own."]],
	["panel", 4, ["Every question, in one place you designed."]],
	["answer", 8, ["Answer, and keep writing."]],
	["carry", 11, ["They get on with it."]],
	["end", 14, []],
]);
/** The poster: the note, and both questions in the panel. */
export const POSTER_AT = beat(30);

/** The note is narrow and the panel wide, with a column for each agent. Their middles, from the middle of the stage. */
const NOTE = { width: 580, height: 770, zoom: 2.2 };
const PANEL = { width: 1130, height: 770, zoom: 2.2 };
const AT = { note: -580, panel: 305 };

const ASKS = { trip: ["Trip planner", "Cabin 4 or cabin 7? Cabin 7 has the boat.", ["Cabin 7", "Cabin 4"]], paint: ["Bill sorter", "Is the paint for home or for work?", ["Home", "Work"]] };
const NONE = (id) => [{ id: `${id}-none`, kind: "empty", text: "Nothing needs you" }];
/** One agent's column: its question's row and answer card, or nothing once it is answered. */
const column = (id, state) => {
	const [title, text, options] = ASKS[id];
	if (state === "gone") return NONE(id);
	return [{ id: `${id}-row`, kind: "waiting", title }, question(id, text, options, state === "picked" ? { value: options[0] } : state === "answered" ? { answered: options[0] } : {})];
};
/** The panel: `trip` and `paint` are "asks", "picked", "answered" or "gone". */
const panel = (trip, paint, pop = null) => ({ id: "panel", kind: "columns", columns: [column("trip", trip), column("paint", paint)], pop });
const agent = (title, sub, done) => ({ title, icon: "bot", sub, status: done ? { text: "Succeeded", tone: "success" } : { text: "Running", tone: "accent" } });
const agents = (trip, bills) => ({ id: "list", kind: "rows", title: "Agents", rows: [agent("Trip planner", "Booking cabin 7", trip), agent("Bill sorter", "Filing the paint", bills)] });

export const WINDOWS = {
	session: {
		head: "Agent session", size: { ...WIDE, height: 560 },
		steps: [
			{ at: beat(8), add: [{ id: "want", kind: "message", side: "end", text: "Give me a panel with everything my agents need from me" }] },
			{ at: beat(12), add: [{ id: "work", kind: "message", ...AGENT, text: "Building a plugin for that: Front desk." }] },
			{ at: beat(13.75), add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built Front desk" }] },
		],
		typed: [{ id: "want", at: beat(8.75), for: beat(2.75) }],
	},
	note: {
		head: "Summer notes", size: NOTE,
		steps: [
			{ at: beat(16), add: [{ id: "title", kind: "heading", text: "Lake weekend" }, { id: "when", kind: "text", text: "14 to 16 June, all four of us." }, { id: "boat", kind: "text", text: "Ask about the cabin with the boat." }, { id: "pack", kind: "text", text: "To pack: boots, hats and a kite." }] },
			{ at: beat(22), add: [{ id: "friend", kind: "text", text: "Mia wants to bring a friend." }] },
			{ at: beat(40.75), add: [{ id: "rods", kind: "text", text: "Pack the fishing rods." }] },
		],
		typed: [{ id: "friend", at: beat(22.1), for: beat(2.75) }, { id: "rods", at: beat(40.85), for: beat(2.4) }],
	},
	desk: {
		head: "Front desk", size: PANEL,
		steps: [
			{ at: beat(16), add: [panel("asks", "gone")] },
			{ at: beat(19), set: { panel: panel("asks", "asks", ".intro-column:last-child > *") } },
			{ at: beat(33.55), set: { panel: panel("picked", "asks") } },
			{ at: beat(35.1), set: { panel: panel("answered", "asks") } },
			{ at: beat(36.25), set: { panel: panel("gone", "asks") } },
			{ at: beat(37.55), set: { panel: panel("gone", "picked") } },
			{ at: beat(39.1), set: { panel: panel("gone", "answered") } },
			{ at: beat(40.25), set: { panel: panel("gone", "gone") } },
		],
	},
	agents: {
		head: "Agents", size: NOTE,
		steps: [{ at: beat(44), add: [agents(false, false)] }, { at: beat(48), set: { list: agents(false, true) } }, { at: beat(51), set: { list: agents(true, true) } }],
	},
};

export const STAGE = [
	{ window: "session", in: beat(8), to: "middle", scale: 1.15, out: beat(15.75) },
	{ window: "note", in: beat(16), to: "left", x: AT.note, out: beat(43.75) },
	{ window: "desk", in: beat(16), to: "right", x: AT.panel, out: beat(55.75) },
	{ window: "agents", in: beat(44), to: "left", x: AT.note, out: beat(55.75) },
];

export const POINTER = [
	{
		window: "desk", from: beat(32.5), until: beat(39.9),
		moves: [
			{ at: beat(33.5), to: ["panel", '[data-item="trip"] [role="option"]'], click: true }, { at: beat(35), to: ["panel", '[data-item="trip"] [data-action="submit"]'], click: true },
			{ at: beat(37.5), to: ["panel", '[data-item="paint"] [role="option"]'], click: true }, { at: beat(39), to: ["panel", '[data-item="paint"] [data-action="submit"]'], click: true },
		],
	},
];
