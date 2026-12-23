// "One idea, a team of agents": the steps of the one video this folder makes. The idea is typed to an agent, which asks
// a short wizard, draws the design, gets it approved and files an initiative with tasks; the queue then works them. Video only: it is not in the package's
// demos, so <Demo name> in a page cannot show it. The format is the demos' own (src/frame.js), with a `stage` key for
// what the window shows around the items (view, tabs, pointer, camera), `click` for a press of the pointer and `sound`
// for what is heard. Content is made up.

const LANES = [{ id: "backlog", title: "Backlog" }, { id: "next", title: "Up next" }, { id: "working", title: "Working" }, { id: "done", title: "Done" }];
const IDEA = "Plan our family trips in one place";
const COMMENT = "Show the drive time between stops";

const QUEUE_TAB = { id: "queue", title: "Work queue", icon: "list-checks" };
const NOTE_TAB = { id: "note", title: "Summer ideas", icon: "file-text" };
const CHAT_TAB = { id: "chat", title: "New session", icon: "messages-square" };
const ASKED_TAB = { ...CHAT_TAB, title: "Plan our family trips…" };
const WIZARD_TAB = { id: "wizard", title: "Trips", icon: "wand-sparkles" };
const DOC_TAB = { id: "doc", title: "Trips", icon: "file-text" };
const APP_TAB = { id: "trips", title: "Trips", icon: "map" };
const TWEAK_TAB = { id: "tweak", title: "New session", icon: "messages-square" };
const TWEAK = "Make this a pie chart";
const AGENT = { kind: "message", author: "Agent", icon: "bot" };

const COND = {
	backlog: { icon: "circle-dashed", text: "In the backlog" },
	queued: { icon: "circle-dot", text: "Queued" },
	running: { icon: "loader", spin: true, tone: "accent", text: "Running" },
	done: { icon: "circle-check", tone: "success", text: "Done" },
	landed: { icon: "circle-check", tone: "success", text: "Landed" },
};

/** Steps that write `text` into item `id` a few letters at a time; the last one takes the caret away. */
function typeSet(id, text, { ms = 90, rest = 500, size = 4, ...first } = {}) {
	const steps = [];
	for (let i = size; i < text.length; i += size) steps.push({ ms, set: { [id]: { text: text.slice(0, i), typing: true } } });
	steps.push({ ms: rest, set: { [id]: { text, typing: false } } });
	Object.assign(steps[0], first);
	return steps;
}

const task = (n, title, state) => ({ id: `k${n}`, kind: "task", key: `HOME-${n}`, title, state, age: "" });
const TASKS = [task(21, "Set up the app", "blocked"), task(22, "Trips screen, as day cards with drive times", "blocked"), task(23, "Packing list", "blocked"), task(24, "Budget", "blocked"), task(25, "Final check", "blocked")];
const ages = (map) => Object.fromEntries(Object.entries(map).map(([id, age]) => [id, { age }]));

export default {
	name: "team",
	label: "One idea built by a team of agents in Helenite",
	title: "You have an idea. Agents build it.",
	subtitle: "No code. You only decide.",
	stage: true,
	lanes: LANES,
	steps: [
		// 1. One line, typed to an agent. This is the helenite-idea skill's flow, in its order.
		{
			ms: 800,
			caption: "Say what you want, in one line",
			stage: { view: "chat", tabs: [NOTE_TAB, CHAT_TAB], active: "chat", address: "New session", side: "queue", running: 0, waiting: 0, pointer: "rest", zoom: { to: "chat-box", scale: 1.3 } },
			add: [{ id: "t19", kind: "ticket", lane: "done", key: "HOME-19", pri: 3, title: "Sort the photo notes by year", cond: COND.done, strip: { name: "Ship", at: 6, of: 5 }, age: "2d", finished: 1 }, { id: "box", kind: "composer", text: "", typing: true }],
		},
		...typeSet("box", IDEA, { rest: 400 }),
		{ ms: 500, stage: { pointer: "chat-send" } },
		{
			ms: 1100, click: true, sound: "click",
			stage: { tabs: [NOTE_TAB, ASKED_TAB], address: ASKED_TAB.title, pointer: "rest" },
			set: { box: { text: "" } },
			add: [{ id: "m1", kind: "message", side: "end", text: IDEA }, { id: "m2", kind: "system", icon: "folder-search", text: "Read your notes and checked the apps you have" }],
		},

		// 2. Its short wizard, in a tab of its own.
		{ ms: 2000, caption: "It asks a few quick questions", sound: "pop", stage: { view: "wizard", tabs: [NOTE_TAB, ASKED_TAB, WIZARD_TAB], active: "wizard", address: "Trips", waiting: 1, pointer: "wiz-next", zoom: { to: "wiz", scale: 1.3 } }, add: [{ id: "wiz", kind: "wizard", step: 0 }] },
		{ ms: 1300, click: true, sound: "click", set: { wiz: { step: 1 } } },
		{ ms: 800, click: true, sound: "click", set: { wiz: { step: 2 } } },
		{ ms: 800, click: true, sound: "click", set: { wiz: { step: 3 } } },
		{ ms: 1100, click: true, sound: "click", set: { wiz: { step: 4 } } },

		// 3. The design note, with drawings, and the review that asks for approval.
		{
			ms: 1700, click: true, sound: "click",
			caption: "It draws it first. Try the drawings.",
			stage: { view: "doc", tabs: [NOTE_TAB, ASKED_TAB, DOC_TAB], active: "doc", address: "Designs/Trips", waiting: 0, pointer: "sat", zoom: { to: "doc", scale: 1.3 } },
			remove: ["wiz"],
			add: [{ id: "m3", kind: "system", icon: "file-pen", text: "Drew the design" }, { id: "doc", kind: "doc", day: "Fri" }],
		},
		{ ms: 2300, click: true, sound: "click", set: { doc: { day: "Sat" } } },
		{
			ms: 1300, sound: "pop",
			caption: "Pick one. Say what to change.",
			stage: { view: "chat", active: "chat", address: ASKED_TAB.title, waiting: 1, pointer: "opt-day", zoom: { to: "review", scale: 1.3 } },
			add: [{ id: "rev", kind: "review", pick: null, text: "" }],
		},
		{ ms: 500, click: true, sound: "click", stage: { pointer: "comment" }, set: { rev: { pick: "day" } } },
		...typeSet("rev", COMMENT, { click: true, rest: 300 }),
		{ ms: 1000, stage: { pointer: "send" } },

		// 4. The plan is filed: an initiative and its tasks, left in Backlog for the person to start.
		{
			ms: 2500, click: true, sound: "click",
			caption: "It turns that into a plan: five tasks",
			stage: { waiting: 0, pointer: "queue", zoom: null },
			remove: ["rev"],
			add: [
				{ id: "m4", ...AGENT, text: "Day cards, with the drive time between stops. Got it." },
				{ id: "m5", kind: "system", icon: "list-plus", text: "Added Trips app to your work queue, with five tasks" },
				{ id: "m6", ...AGENT, text: "It is in Backlog. Move it to Up next when you want it built." },
				{ id: "t20", kind: "ticket", lane: "backlog", key: "HOME-20", title: "Trips app", init: { done: 0, total: 5 }, cond: COND.backlog, age: "now" },
				...TASKS,
			],
		},
		{ ms: 1000, click: true, sound: "click", stage: { view: "board", tabs: [NOTE_TAB, ASKED_TAB, DOC_TAB, QUEUE_TAB], active: "queue", address: "Work queue", pointer: "t20" } },
		{ ms: 1200, caption: "You say go", sound: "click", set: { t20: { lane: "next", cond: COND.queued } } },
		{ ms: 1200, click: true, sound: "click", stage: { view: "initiative", address: "HOME-20 Trips app", tabs: [NOTE_TAB, ASKED_TAB, DOC_TAB, { ...QUEUE_TAB, title: "HOME-20 Trips app" }], pointer: "rest", zoom: { to: "k23", scale: 1.2 } }, set: { k21: { state: "queued" } } },

		// 5. The set-up task first, then three at once, briskly. The person chose to show three at once: see the doc.
		{ ms: 1100, caption: "First, one agent gets it started", sound: "pop", stage: { running: 1 }, set: { t20: { lane: "working", cond: COND.running }, k21: { state: "run", age: "now" } } },
		{ ms: 900, sound: "done", stage: { running: 0 }, set: { t20: { init: { done: 1, total: 5 } }, k21: { state: "done", age: "6m" }, k22: { state: "queued" }, k23: { state: "queued" }, k24: { state: "queued" } } },
		{ ms: 350, caption: "Then three agents build at the same time", sound: "pop", stage: { running: 1 }, set: { k22: { state: "run", age: "now" } } },
		{ ms: 350, sound: "pop", stage: { running: 2 }, set: { k23: { state: "run", age: "now" } } },
		{ ms: 800, sound: "pop", stage: { running: 3 }, set: { k24: { state: "run", age: "now" } } },
		{ ms: 800, set: ages({ k22: "15m", k23: "14m", k24: "14m" }) },

		// 6. One of the three has a question. The other two keep working.
		{
			ms: 1100,
			caption: "One has a question. You pick.",
			sound: "pop",
			stage: { running: 2, waiting: 1, pointer: "opt-trip", zoom: null },
			set: { k24: { state: "asks", age: "15m" }, t20: { needs: true } },
			add: [{ id: "dlg", kind: "question", pick: null }],
		},
		{ ms: 600, click: true, sound: "click", set: { dlg: { pick: "trip" } } },
		{ ms: 500, stage: { pointer: "send" } },
		{ ms: 700, click: true, sound: "click", stage: { running: 3, waiting: 0, pointer: "rest", zoom: { to: "k23", scale: 1.2 } }, remove: ["dlg"], set: { k24: { state: "run", age: "16m" }, t20: { needs: false } } },

		// 7. Finished and checked. The card moves to Done unseen: the video goes straight to the app.
		{ ms: 500, caption: "Checked, and done", sound: "done", stage: { running: 2 }, set: { k22: { state: "done", age: "21m" }, t20: { init: { done: 2, total: 5 } } } },
		{ ms: 400, sound: "done", stage: { running: 1 }, set: { k23: { state: "done", age: "22m" }, t20: { init: { done: 3, total: 5 } } } },
		{ ms: 700, sound: "done", set: { k24: { state: "done", age: "24m" }, k25: { state: "run", age: "now" }, t20: { init: { done: 4, total: 5 } } } },
		{ ms: 1100, sound: "done", stage: { running: 0, pointer: "apps", zoom: null }, set: { k25: { state: "done", age: "7m" }, t20: { init: { done: 5, total: 5 }, lane: "done", finished: 3, cond: COND.landed, age: "52m" } } },

		// 8. The app, in the same window. It asks once for the notes it uses.
		{ ms: 800, click: true, sound: "click", caption: "Your app, ready to use", stage: { side: "apps", pointer: "app-trips" } },
		{ ms: 1000, click: true, sound: "pop", stage: { pointer: "allow" }, add: [{ id: "allow", kind: "allow" }] },
		{ ms: 1400, click: true, sound: "click", stage: { view: "app", address: "Trips", tabs: [NOTE_TAB, DOC_TAB, QUEUE_TAB, APP_TAB], active: "trips", pointer: "torch", zoom: { to: "torch", scale: 1.25 } }, remove: ["allow"], add: [{ id: "app", kind: "app", packed: ["pegs", "swim", "sun"] }] },
		{ ms: 2300, click: true, sound: "click", stage: { pointer: "rest", zoom: null }, set: { app: { packed: ["pegs", "swim", "sun", "torch"] } } },

		// 9. One part changed by asking. The gesture is the app's own: a right-click in a running app offers
		// "Start a session about this", and the session opens with a Context card of where the person was.
		{ ms: 1000, caption: "Want one part different? Point at it.", stage: { pointer: "budget", zoom: { to: "budget", scale: 1.4 } } },
		{ ms: 1400, click: true, sound: "pop", stage: { pointer: "menu-session" }, add: [{ id: "menu", kind: "menu" }] },
		{
			ms: 1000, click: true, sound: "click",
			caption: "Ask for the change, in your own words",
			stage: { view: "chat", tabs: [NOTE_TAB, QUEUE_TAB, APP_TAB, TWEAK_TAB], active: "tweak", address: "New session", pointer: "rest", zoom: { to: "chat-box", scale: 1.3 } },
			remove: ["menu", "m1", "m2", "m3", "m4", "m5", "m6"],
			add: [{ id: "ctx", kind: "context", app: "Trips", element: "Budget card" }],
			set: { box: { text: "", typing: true } },
		},
		...typeSet("box", TWEAK, { rest: 400 }),
		{ ms: 500, stage: { pointer: "chat-send" } },
		{
			ms: 1300, click: true, sound: "click",
			stage: { tabs: [NOTE_TAB, QUEUE_TAB, APP_TAB, { ...TWEAK_TAB, title: TWEAK }], address: TWEAK, pointer: "tab-trips" },
			remove: ["ctx"],
			set: { box: { text: "" } },
			add: [{ id: "n1", kind: "message", side: "end", text: TWEAK }, { id: "n2", kind: "system", icon: "check", text: "Changed only the Budget panel" }],
		},
		{ ms: 900, click: true, sound: "click", stage: { view: "app", active: "trips", address: "Trips", pointer: "rest", zoom: { to: "budget", scale: 1.4 } } },
		{ ms: 2300, caption: "Only that part changes", sound: "done", set: { app: { budget: "pie" } } },
		{ ms: 2900, stage: { zoom: null } },
	],
};
