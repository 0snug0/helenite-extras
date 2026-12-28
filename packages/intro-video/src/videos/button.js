// "Put an agent behind a button": a made-up party app whose buttons use an agent three ways. One writes the invitation
// (`api.agent.complete`), one makes a picture (`api.agent.picture`, on the user's Antigravity plan), and one starts a
// session (`api.agent.ask`) whose question the app shows (`api.inbox.list`) and Helenite's own dialog answers
// (`api.inbox.open`). Times are beats of the music; a window is a demo whose steps have `at`, as in ../scenes.js.
import { AGENT, DIALOG, DURATION, HALF, beat, question, scenes } from "./shared.js";

const SHORT = { ...HALF, height: 740 };

export { DURATION };
export const SCENES = scenes([
	["line", 0, ["Put an agent", "behind a button"]],
	["write", 2, ["Press once. The words are written."]],
	["picture", 5, ["Or a picture, made for the page."]],
	["ask", 7, ["Bigger job? Its questions come to you."]],
	["lands", 11, ["The answer lands where you need it."]],
	["end", 14, []],
]);
/** The poster: the question in the app, and the session that asked it. */
export const POSTER_AT = beat(34.5);

const INVITE = "Come and dig for treasure! Saturday at 2, in our garden. Bring boots.";
const ASKS = "Any allergies to plan around?";
const WRITE = { icon: "pencil", label: "Write it" };
const DRAW = { icon: "image", label: "Make a picture" };
// A step gives the whole card: what it leaves out is gone, not kept from the step before.
const invite = (more) => ({ id: "invite", kind: "panel", title: "Invitation", actions: [WRITE, DRAW], text: null, muted: null, picture: null, pop: null, ...more });
const food = (more) => ({ id: "food", kind: "panel", title: "Food", actions: [{ icon: "bot", label: "Plan the food" }], muted: null, ask: null, rows: null, pop: null, ...more });
const FOOD = [{ title: "Cheese sandwiches", icon: "check" }, { title: "Fruit skewers", icon: "check" }, { title: "Chocolate cake, no nuts", icon: "check" }];
const dish = (n) => ({ food: food({ rows: FOOD.slice(0, n), pop: ".hel-list-row:last-child" }) });

export const WINDOWS = {
	party: {
		head: "Mia’s party", size: SHORT,
		steps: [
			{ at: beat(8), add: [invite({ muted: "Nothing written yet" }), food({ muted: "Nothing planned yet" })] },
			{ at: beat(11.1), set: { invite: invite({ actions: [{ ...WRITE, busy: true }, DRAW], muted: "Writing" }) } },
			{ at: beat(12.5), set: { invite: invite({ text: INVITE }) } },
			{ at: beat(22.1), set: { invite: invite({ text: INVITE, actions: [WRITE, { ...DRAW, busy: true }], muted: "Making a picture" }) } },
			{ at: beat(24.5), set: { invite: invite({ text: INVITE, picture: "treasure", pop: ".intro-picture" }) } },
			{ at: beat(33.5), set: { food: food({ ask: { text: ASKS, button: "Answer" }, pop: ".intro-card-ask" }) } },
			{ at: beat(40.2), set: { food: food({ muted: "Planning, with no nuts" }) } },
			{ at: beat(45.5), set: dish(1) },
			{ at: beat(47), set: dish(2) },
			{ at: beat(48.5), set: dish(3) },
		],
		// The words come as one answer; the app writes them out. No keys are heard for it.
		typed: [{ id: "invite", at: beat(12.5), for: beat(3), quiet: true }],
	},
	session: {
		head: "Mia’s party: Plan the food", size: SHORT,
		steps: [
			{ at: beat(30.5), add: [{ id: "from", kind: "message", side: "end", text: "[from the \"party\" app] Plan the food for 12 children" }] },
			{ at: beat(32), add: [{ id: "reads", kind: "message", ...AGENT, text: "Reading the guest list." }] },
			{ at: beat(33.5), add: [{ id: "waits", kind: "system", icon: "circle-help", text: "Waiting for your answer" }] },
			{ at: beat(40.2), remove: ["waits"], add: [{ id: "told", kind: "system", icon: "circle-check", text: "Answered: No nuts" }] },
			{ at: beat(42), add: [{ id: "plans", kind: "message", ...AGENT, text: "No nuts, then. Planning the food." }] },
			// The newest line takes the place of the one before, so the session still fits its window.
			{ at: beat(49.5), remove: ["plans"], add: [{ id: "done", kind: "message", ...AGENT, text: "Done. The food is in your app." }] },
		],
	},
	answer: {
		head: "Mia’s party", size: { ...DIALOG, height: 800 }, dialog: true,
		steps: [
			{ at: beat(35.7), add: [question("q", ASKS, ["No nuts", "No dairy", "None"], { snooze: true })] },
			{ at: beat(37.55), set: { q: { value: "No nuts" } } },
		],
	},
};

/** When each window comes (`in`), where (`to`), where it moves to and when it goes (`out`). */
export const STAGE = [
	{ window: "party", in: beat(8), to: "middle", scale: 1.1, moves: [{ at: beat(30), to: "left" }, { at: beat(52.5), to: "middle" }], out: beat(55.75) },
	{ window: "session", in: beat(30.5), to: "right", slide: true, out: beat(52.5) },
	{ window: "answer", in: beat(35.7), to: "over", out: beat(39.9) },
];

/** What the pointer presses: `to` is an item and a part inside it, in the step shown at that moment. */
export const POINTER = [
	{ window: "party", from: beat(9.5), moves: [{ at: beat(11), to: ["invite", '[data-action="pencil"]'], click: true }], until: beat(12) },
	{ window: "party", from: beat(20.5), moves: [{ at: beat(22), to: ["invite", '[data-action="image"]'], click: true }], until: beat(23) },
	{ window: "party", from: beat(28.25), moves: [{ at: beat(29.5), to: ["food", '[data-action="bot"]'], click: true }], until: beat(30) },
	{ window: "party", from: beat(34.6), moves: [{ at: beat(35.5), to: ["food", '[data-action="answer"]'], click: true }], until: beat(35.9) },
	{ window: "answer", from: beat(36.3), moves: [{ at: beat(37.5), to: ["q", '[role="option"]'], click: true }, { at: beat(39.5), to: ["q", '[data-action="submit"]'], click: true }], until: beat(39.9) },
];
