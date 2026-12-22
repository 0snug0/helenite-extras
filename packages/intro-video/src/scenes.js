// The intro video as data: what each scene says, when it says it, and what its windows show. Times are in beats
// of the music (`beat`), so everything lands on it; the numbers that come out are seconds from the start. A window is a demo (packages/demos: `{ head, rail, steps }`), except that a step has `at`, the
// second it happens, instead of how long it stays. draw.js draws every step once, and timeline.js shows them in turn.

export const SIZE = { width: 1920, height: 1080 };
export const FPS = 30;
/** The music is 95 beats a minute. The video is 72 beats (18 bars) of it. */
export const BPM = 95;
const beat = (n) => (n * 60) / BPM;
/** Those 72 beats, rounded up to a whole second. */
export const DURATION = 46;
/** The moment the poster shows (the session), with the menu open again (timeline.js). */
export const POSTER_AT = beat(30.5);

/** The words on the screen, one entry per scene. `lines` are drawn one under the other. */
export const SCENES = [
	{ id: "line", start: 0, end: beat(4), big: true, lines: ["Work with your harness,", "not around it"] },
	{ id: "build", start: beat(4), end: beat(16), lines: ["Describe a small app. Open it in a tab."] },
	{ id: "session", start: beat(16), end: beat(32), lines: ["Start a session from what you are looking at"] },
	{ id: "ticket", start: beat(32), end: beat(56), lines: ["Turn an idea into a ticket.", "Pick a design, and it gets built."] },
	{ id: "end", start: beat(56), end: beat(64), logo: true, lines: ["Claude Code, Codex and other coding agents,", "in the place where you plan, write and build."] },
	{ id: "theme", start: beat(64), end: DURATION, lines: ["It follows your theme, light or dark."] },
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
			{ at: beat(4), add: [{ id: "ask", kind: "message", side: "end", text: "Make a reading list app" }] },
			{ at: beat(8), add: [{ id: "work", kind: "message", ...AGENT, text: "Building it now." }] },
			{ at: beat(9.5), remove: ["work"], add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built Reading list" }] },
			{ at: beat(11), rail: { items: ["Habits", "Reading list"], active: "Reading list" }, add: [app()] },
			{ at: beat(13), head: "Reading list", remove: ["ask", "made"] },
		],
		typed: [{ id: "ask", at: beat(5), for: beat(2.25) }],
	},
	app: {
		head: "Reading list",
		steps: [{ at: beat(16), add: [app()] }, { at: beat(27), set: { app: app((n) => AUTHORS[n]) } }],
	},
	session: {
		head: "Agent session",
		steps: [
			{ at: beat(22), add: [{ id: "from", kind: "context", title: "Reading list", icon: "layout-grid", text: BOOKS[PICKED].title }] },
			{ at: beat(23), add: [{ id: "ask", kind: "message", side: "end", text: "Show the author here" }] },
			{ at: beat(27), add: [{ id: "done", kind: "message", ...AGENT, text: "Added the author under each title." }] },
		],
		typed: [{ id: "ask", at: beat(23.25), for: beat(2.25) }],
	},
	queue: {
		head: "Work queue",
		rail: { title: "Queue", items: ["Board", "Needs you", "Done"], active: "Board" },
		steps: [
			{
				at: beat(32),
				add: [
					BOARD,
					{ id: "tags", kind: "ticket", lane: "next", title: "Tidy the tag list" },
					{ id: "import", kind: "ticket", lane: "done", title: "Fix the import", chip: { text: "Merged", tone: "success", icon: "git-merge" } },
					{ id: "add", kind: "composer", title: "Add a ticket", icon: "ticket-plus", text: TICKET },
				],
			},
			{ at: beat(36.5), remove: ["add"], add: [{ id: "idea", kind: "ticket", lane: "next", title: TICKET }] },
			{ at: beat(38), set: { idea: { lane: "doing", chip: { text: "Drawing", tone: "accent", icon: "bot" } } } },
			{ at: beat(40), set: { idea: { tone: "warning", chip: { text: "Needs you", tone: "warning", icon: "circle-help" } } } },
			{ at: beat(41.5), head: `${TICKET} · Pick a design`, rail: { active: "Needs you" }, remove: ["board"], add: [{ id: "designs", kind: "designs", designs: DESIGNS }] },
			{ at: beat(48), head: "Work queue", rail: { active: "Board" }, remove: ["designs"], add: [BOARD], set: { idea: { tone: "default", chip: { text: "Building", tone: "accent", icon: "bot" } } } },
			{ at: beat(50), set: { idea: { lane: "done", chip: { text: "Merged", tone: "success", icon: "git-merge" } } } },
		],
		typed: [{ id: "add", at: beat(33), for: beat(2.75) }],
	},
	result: { head: "Reading list", rail: { title: "Apps", items: ["Habits", "Reading list"], active: "Reading list" }, steps: [{ at: beat(52), add: [progress("app", "Reading list", "bar")] }] },
};

/** The colour schemes the last scene switches between, as the app's setting names them. */
export const SCHEMES = [{ value: "light", text: "Light" }, { value: "dark", text: "Dark" }];
const setting = (value) => ({ id: "scheme", kind: "setting", title: "Base color scheme", options: SCHEMES, value });
WINDOWS.themed = { head: "Reading list", steps: [{ at: beat(64), add: [progress("app", "Reading list", "bar")] }] };
WINDOWS.scheme = {
	head: "Appearance",
	steps: [{ at: beat(64), add: [setting("light")] }, { at: beat(68), set: { scheme: { value: "dark" } } }],
};
/** The scheme's list: open from the first click until the second, which switches the whole stage to dark. */
export const SCHEME_MENU = { from: beat(66.05), picked: beat(67.4), until: beat(68) };

/** When the pointer is where: it moves to `to` (a name timeline.js knows) and, with `click`, presses at that moment. */
export const POINTER = [
	{ window: "app", from: beat(17), moves: [{ at: beat(18), to: "row", click: true }, { at: beat(19.75), to: "session" }, { at: beat(21), to: "session", click: true }], until: beat(21.5) },
	{ window: "queue", from: beat(35), moves: [{ at: beat(36), to: "send", click: true }], until: beat(36.6) },
	{ window: "queue", from: beat(42), moves: [{ at: beat(43), to: "third" }, { at: beat(44.5), to: "second" }, { at: beat(46), to: "first", click: true }], until: beat(47) },
	{ window: "scheme", from: beat(65), moves: [{ at: beat(66), to: "dropdown", click: true }, { at: beat(68), to: "dark", click: true }], until: beat(69) },
];
/** The menu on the picked book: open from the first click until the second. */
export const MENU_OPEN = { from: beat(18.05), picked: beat(19.6), until: beat(21.2) };
/** The picked design is marked from the click on. */
export const DESIGN_PICKED = beat(46);
/** What the rest of timeline.js times: when windows come, go and move. */
export const MOMENTS = { appAside: beat(21.5), sessionIn: beat(22), changed: beat(27), designs: beat(41.5), queueOut: beat(51.5), result: beat(52), light: beat(64), dark: beat(68), nudge: [beat(2), beat(60)] };
