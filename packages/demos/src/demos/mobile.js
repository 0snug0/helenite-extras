// One app on web and iPhone, filmed as a video: a chores app asked for and published, shown in a browser and on a
// phone, then a ticket filed from the phone. Helenite cannot do that last part yet, so the title card and every
// caption from there on say "Concept".
import { typeIn } from "../frame.js";

const CHORES = [{ id: "bins", text: "Bins out, Leo" }, { id: "cat", text: "Feed the cat, Mia" }, { id: "laundry", text: "Laundry, Dad" }];
const LIST = { title: "Chores", options: CHORES, done: ["bins", "cat"] };
const LANES = [{ id: "ready", title: "Ready" }, { id: "doing", title: "Doing" }, { id: "done", title: "Done" }];
const all = CHORES.map((chore) => chore.id);

export default {
	name: "mobile",
	label: "A concept: one app on web and iPhone, with a ticket filed from the phone",
	title: "One app, two screens",
	subtitle: "Concept: a chores app for web and iPhone",
	rail: { title: "Project", items: ["Chores", "Work queue"], active: "Chores" },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Make a chore app for the web and iPhone" }, { caption: "Ask for one app", ms: 240, rest: 1200 }),
		{
			ms: 2600,
			caption: "The agent writes it",
			add: [
				{ id: "code", kind: "code", title: "Apps/Chores/src/App.jsx", text: "<CheckList\n  options={chores} />" },
				{ id: "wrote", kind: "system", icon: "circle-check", text: "Wrote the chores app" },
			],
		},
		{ ms: 2400, caption: "Publish it to the web", remove: ["ask", "code", "wrote"], add: [{ id: "web", kind: "browser", url: "ourhome.example", list: LIST }] },
		{ ms: 2800, caption: "The same app on your iPhone", add: [{ id: "phone", kind: "phone", ...LIST }] },
		{ ms: 2400, caption: "Tick a chore, both stay in step", set: { web: { list: { ...LIST, done: all } }, phone: { done: all } } },
		{ ms: 2200, caption: "Concept: file a ticket from the phone", set: { phone: { button: "New ticket" } } },
		{ ms: 2000, caption: "Concept: say what to change", set: { phone: { note: "Bigger tick boxes" } } },
		{ ms: 2400, caption: "Concept: sent from the phone", set: { web: { url: "Work queue", list: null, chip: "New: Bigger tick boxes" }, phone: { button: null, note: "Ticket filed" } } },
		{
			ms: 2600,
			caption: "Concept: it lands in your work queue",
			rail: { active: "Work queue" },
			remove: ["web", "phone"],
			add: [
				{ id: "board", kind: "board", label: "Work queue", lanes: LANES },
				{ id: "published", kind: "ticket", lane: "done", title: "Publish chores app", chip: { text: "Done", tone: "success", icon: "circle-check" } },
				{ id: "boxes", kind: "ticket", lane: "ready", title: "Bigger tick boxes on iPhone", chip: { text: "New", tone: "accent" } },
			],
		},
		{ ms: 3000, caption: "Concept: an agent picks it up", set: { boxes: { lane: "doing", chip: { text: "Doing", tone: "accent", icon: "bot" } } } },
	],
};
