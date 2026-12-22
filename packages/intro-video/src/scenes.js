// The intro video as data: what each scene says, when it says it, and what its windows show. Times are seconds from the
// start of the video. A window is a demo (packages/demos: `{ head, rail, steps }`), except that a step has `at`, the
// second it happens, instead of how long it stays. draw.js draws every step once, and timeline.js shows them in turn.

export const SIZE = { width: 1920, height: 1080 };
export const FPS = 30;
export const DURATION = 48;
/** The moment the poster shows (the session), with the menu open again (timeline.js). */
export const POSTER_AT = 27;

/** The words on the screen, one entry per scene. `lines` are drawn one under the other. */
export const SCENES = [
	{ id: "line", start: 0, end: 4, big: true, lines: ["Work with your harness,", "not around it"] },
	{ id: "build", start: 4, end: 12, lines: ["Describe a small app. Open it in a tab."] },
	{ id: "problem", start: 12, end: 18, lines: ["Your work is in one window.", "Your agent is in another."] },
	{ id: "session", start: 18, end: 28, lines: ["Start a session from what you are looking at"] },
	{ id: "ticket", start: 28, end: 44, lines: ["Turn an idea into a ticket.", "Pick a design, and it gets built."] },
	{ id: "end", start: 44, end: 48, logo: true, lines: ["Claude Code, Codex and other coding agents,", "in the place where you plan, write and build."] },
];

// The books and their authors are made up.
const BOOKS = [
	{ title: "The Quiet Orchard", status: { text: "Reading", tone: "accent" } },
	{ title: "A Year of Small Boats", status: { text: "Next" } },
	{ title: "Field Notes on Moss", status: { text: "Done", tone: "success" } },
];
const AUTHORS = ["Orla Fennimore", "Tobin Marsh", "Wren Alder"];
/** How far along each book is, of 100. */
const READ = [62, 0, 100];
const app = (sub) => ({ id: "app", kind: "app", title: "Reading list", icon: "book-open", rows: BOOKS.map((book, n) => (sub ? { ...book, sub: sub(n) } : book)) });
const progress = (id, title, look) => ({ id, kind: "progress", title, look, rows: BOOKS.map((book, n) => ({ title: book.title, read: READ[n] })) });
/** The ticket's designs: the same list drawn three ways, the first of which is picked. */
const DESIGNS = [progress("bar", "Bar", "bar"), progress("ring", "Ring", "ring"), progress("number", "Number", "number")];
const AGENT = { author: "Agent", icon: "bot" };
const LANES = [{ id: "next", title: "Up next" }, { id: "doing", title: "Doing" }, { id: "done", title: "Done" }];

const BOARD = { id: "board", kind: "board", label: "Work queue", lanes: LANES };
const TICKET = "Show how far I am in each book";

/** The book the menu opens on, by its place in the list. */
export const PICKED = 1;
export const MENU = [
	{ text: "New ticket about this", icon: "ticket-plus" },
	{ text: "Start a session about this", icon: "message-square-plus" },
];

/** Every window, by name. `typed` steps write an item's text (`id`) letter by letter, `for` seconds long. */
export const WINDOWS = {
	build: {
		head: "New app",
		rail: { title: "Apps", items: ["Habits"], active: null },
		steps: [
			{ at: 4, add: [{ id: "ask", kind: "message", side: "end", text: "Make a reading list app" }] },
			{ at: 6.8, add: [{ id: "work", kind: "message", ...AGENT, text: "Building it now." }] },
			{ at: 8.3, remove: ["work"], add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built Reading list" }] },
			{ at: 9, rail: { items: ["Habits", "Reading list"], active: "Reading list" }, add: [app()] },
			{ at: 10.6, head: "Reading list", remove: ["ask", "made"] },
		],
		typed: [{ id: "ask", at: 4.9, for: 1.4 }],
	},
	work: { head: "Reading list", steps: [{ at: 12, add: [app()] }] },
	terminal: {
		head: "Terminal",
		steps: [{ at: 12, add: [{ id: "prompt", kind: "terminal", text: "> In my reading list app, on the page that lists the books, show the author under each title" }] }],
		typed: [{ id: "prompt", at: 13.4, for: 3.4 }],
	},
	app: {
		head: "Reading list",
		steps: [{ at: 18, add: [app()] }, { at: 25.4, set: { app: app((n) => AUTHORS[n]) } }],
	},
	session: {
		head: "Agent session",
		steps: [
			{ at: 21.9, add: [{ id: "from", kind: "context", title: "Reading list", icon: "layout-grid", text: BOOKS[PICKED].title }] },
			{ at: 22.8, add: [{ id: "ask", kind: "message", side: "end", text: "Show the author here" }] },
			{ at: 25.4, add: [{ id: "done", kind: "message", ...AGENT, text: "Added the author under each title." }] },
		],
		typed: [{ id: "ask", at: 22.9, for: 1.3 }],
	},
	queue: {
		head: "Work queue",
		rail: { title: "Queue", items: ["Board", "Needs you", "Done"], active: "Board" },
		steps: [
			{
				at: 28,
				add: [
					BOARD,
					{ id: "tags", kind: "ticket", lane: "next", title: "Tidy the tag list" },
					{ id: "import", kind: "ticket", lane: "done", title: "Fix the import", chip: { text: "Merged", tone: "success", icon: "git-merge" } },
					{ id: "add", kind: "composer", title: "Add a ticket", icon: "ticket-plus", text: TICKET },
				],
			},
			{ at: 31, remove: ["add"], add: [{ id: "idea", kind: "ticket", lane: "next", title: TICKET }] },
			{ at: 31.8, set: { idea: { lane: "doing", chip: { text: "Drawing", tone: "accent", icon: "bot" } } } },
			{ at: 33.1, set: { idea: { tone: "warning", chip: { text: "Needs you", tone: "warning", icon: "circle-help" } } } },
			{ at: 34, head: `${TICKET} · Pick a design`, rail: { active: "Needs you" }, remove: ["board"], add: [{ id: "designs", kind: "designs", designs: DESIGNS }] },
			{ at: 38.2, head: "Work queue", rail: { active: "Board" }, remove: ["designs"], add: [BOARD], set: { idea: { tone: "default", chip: { text: "Building", tone: "accent", icon: "bot" } } } },
			{ at: 39.4, set: { idea: { lane: "done", chip: { text: "Merged", tone: "success", icon: "git-merge" } } } },
		],
		typed: [{ id: "add", at: 28.8, for: 1.6 }],
	},
	result: { head: "Reading list", rail: { title: "Apps", items: ["Habits", "Reading list"], active: "Reading list" }, steps: [{ at: 41, add: [progress("app", "Reading list", "bar")] }] },
};

/** When the pointer is where: it moves to `to` (a name timeline.js knows) and, with `click`, presses at that moment. */
export const POINTER = [
	{ window: "app", from: 18.9, moves: [{ at: 19.7, to: "row", click: true }, { at: 20.7, to: "session" }, { at: 21.5, to: "session", click: true }], until: 21.9 },
	{ window: "queue", from: 30.2, moves: [{ at: 30.8, to: "send", click: true }], until: 31.2 },
	{ window: "queue", from: 34.8, moves: [{ at: 35.6, to: "third" }, { at: 36.4, to: "second" }, { at: 37.2, to: "first", click: true }], until: 37.9 },
];
/** The menu on the picked book: open from the first click until the second. */
export const MENU_OPEN = { from: 19.75, picked: 20.6, until: 21.65 };
/** The picked design is marked from the click on. */
export const DESIGN_PICKED = 37.25;
