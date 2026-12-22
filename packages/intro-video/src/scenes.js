// The intro video as data: what each scene says, when it says it, and what its windows show. Times are seconds from the
// start of the video. A window is a demo (packages/demos: `{ head, rail, steps }`), except that a step has `at`, the
// second it happens, instead of how long it stays. draw.js draws every step once, and timeline.js shows them in turn.

export const SIZE = { width: 1920, height: 1080 };
export const FPS = 30;
export const DURATION = 40;
/** The moment the poster shows (scene 4), with the menu open again (timeline.js). */
export const POSTER_AT = 24;

/** The words on the screen, one entry per scene. `lines` are drawn one under the other. */
export const SCENES = [
	{ id: "problem", start: 0, end: 4, lines: ["Your work is in one window.", "Your agent is in another."] },
	{ id: "line", start: 4, end: 7, big: true, lines: ["Work with your harness,", "not around it"] },
	{ id: "build", start: 7, end: 15, lines: ["Describe a small app. Open it in a tab."] },
	{ id: "session", start: 15, end: 25, lines: ["Start a session from what you are looking at"] },
	{ id: "ticket", start: 25, end: 36, lines: ["Turn an idea into a ticket.", "The agent asks when it needs you."] },
	{ id: "end", start: 36, end: 40, logo: true, lines: ["Claude Code, Codex and other coding agents,", "in the place where you plan, write and build."] },
];

// The books and their authors are made up.
const BOOKS = [
	{ title: "The Quiet Orchard", status: { text: "Reading", tone: "accent" } },
	{ title: "A Year of Small Boats", status: { text: "Next" } },
	{ title: "Field Notes on Moss", status: { text: "Done", tone: "success" } },
];
const AUTHORS = ["Orla Fennimore", "Tobin Marsh", "Wren Alder"];
const FINISHED = ["Not finished yet", "Not finished yet", "Finished 14 Dec 2026"];
const app = (sub) => ({ id: "app", kind: "app", title: "Reading list", icon: "book-open", rows: BOOKS.map((book, n) => (sub ? { ...book, sub: sub(n) } : book)) });
const AGENT = { author: "Agent", icon: "bot" };
const LANES = [{ id: "next", title: "Up next" }, { id: "doing", title: "Doing" }, { id: "done", title: "Done" }];

/** The book the menu opens on, by its place in the list. */
export const PICKED = 1;
export const MENU = [
	{ text: "New ticket about this", icon: "ticket-plus" },
	{ text: "Start a session about this", icon: "message-square-plus" },
];

/** Every window, by name. `typed` steps write an item's text (`id`) letter by letter, `for` seconds long. */
export const WINDOWS = {
	work: { head: "Reading list", steps: [{ at: 0, add: [app()] }] },
	terminal: {
		head: "Terminal",
		steps: [{ at: 0, add: [{ id: "prompt", kind: "terminal", text: "> In my reading list app, the page with the books, the second row, the one that says “Next”…" }] }],
		typed: [{ id: "prompt", at: 0.9, for: 2.5 }],
	},
	build: {
		head: "New app",
		rail: { title: "Apps", items: ["Habits"], active: null },
		steps: [
			{ at: 7, add: [{ id: "ask", kind: "message", side: "end", text: "Make a reading list app" }] },
			{ at: 9.8, add: [{ id: "work", kind: "message", ...AGENT, text: "Building it now." }] },
			{ at: 11.3, remove: ["work"], add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built Reading list" }] },
			{ at: 12, rail: { items: ["Habits", "Reading list"], active: "Reading list" }, add: [app()] },
			{ at: 13.6, head: "Reading list", remove: ["ask", "made"] },
		],
		typed: [{ id: "ask", at: 7.9, for: 1.4 }],
	},
	app: {
		head: "Reading list",
		steps: [{ at: 15, add: [app()] }, { at: 22.4, set: { app: app((n) => AUTHORS[n]) } }],
	},
	session: {
		head: "Agent session",
		steps: [
			{ at: 18.9, add: [{ id: "from", kind: "context", title: "Reading list", icon: "layout-grid", text: BOOKS[PICKED].title }] },
			{ at: 19.8, add: [{ id: "ask", kind: "message", side: "end", text: "Show the author here" }] },
			{ at: 22.4, add: [{ id: "done", kind: "message", ...AGENT, text: "Added the author under each title." }] },
		],
		typed: [{ id: "ask", at: 19.9, for: 1.3 }],
	},
	queue: {
		head: "Work queue",
		rail: { title: "Queue", items: ["Board", "Needs you", "Done"], active: "Board" },
		steps: [
			{
				at: 25,
				add: [
					{ id: "board", kind: "board", label: "Work queue", lanes: LANES },
					{ id: "tags", kind: "ticket", lane: "next", title: "Tidy the tag list" },
					{ id: "import", kind: "ticket", lane: "done", title: "Fix the import", chip: { text: "Merged", tone: "success", icon: "git-merge" } },
					{ id: "add", kind: "composer", title: "Add a ticket", icon: "ticket-plus", text: "Add a finished date to each book" },
				],
			},
			{ at: 28, remove: ["add"], add: [{ id: "dates", kind: "ticket", lane: "next", title: "Add a finished date to each book" }] },
			{ at: 28.9, set: { dates: { lane: "doing", chip: { text: "Working", tone: "accent", icon: "bot" } } } },
			{ at: 30.2, set: { dates: { tone: "warning", chip: { text: "Needs you", tone: "warning", icon: "circle-help" } } }, add: [{ id: "which", kind: "question", title: "Which date format?", options: ["14 Dec 2026", "2026-12-14"] }] },
			{ at: 32.4, remove: ["which"], set: { dates: { tone: "default", chip: { text: "Working", tone: "accent", icon: "bot" } } } },
			{ at: 33.3, set: { dates: { lane: "done", chip: { text: "Merged", tone: "success", icon: "git-merge" } } } },
		],
		typed: [{ id: "add", at: 25.8, for: 1.6 }],
	},
	dates: { head: "Reading list", rail: { title: "Apps", items: ["Habits", "Reading list"], active: "Reading list" }, steps: [{ at: 34.6, add: [app((n) => `${AUTHORS[n]} · ${FINISHED[n]}`)] }] },
};

/** When the pointer is where: it moves to `to` (a name timeline.js knows) and, with `click`, presses at that moment. */
export const POINTER = [
	{ window: "app", from: 15.9, moves: [{ at: 16.7, to: "row", click: true }, { at: 17.7, to: "session" }, { at: 18.5, to: "session", click: true }], until: 18.9 },
	{ window: "queue", from: 27.2, moves: [{ at: 27.8, to: "send", click: true }], until: 28.2 },
	{ window: "queue", from: 31.2, moves: [{ at: 32.1, to: "answer", click: true }], until: 32.5 },
];
/** The menu on the picked book: open from the first click until the second. */
export const MENU_OPEN = { from: 16.75, picked: 17.6, until: 18.65 };
