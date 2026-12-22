// A widget made by asking for it: a habit tracker, the request, the second view the agent adds to app.md, the widget in
// the side panel (Small) and in a daily note (Medium), a click that opens the tracker, and the accent turning orange.
import { typeIn } from "../frame.js";

const CODE = "views:\n  - id: widget\n    placement: [sidebar, embed]";
const HABITS = [
	{ title: "Stretch", status: { text: "Done", tone: "success" } },
	{ title: "Read", status: { text: "Done", tone: "success" } },
	{ title: "Walk" },
];
const tracker = { id: "app", kind: "app", title: "Habits", icon: "list-checks", rows: HABITS };
const note = [
	{ id: "title", kind: "heading", text: "Daily note" },
	{ id: "today", kind: "widget", title: "Today", options: [{ id: "stretch", text: "Stretch" }, { id: "read", text: "Read" }, { id: "walk", text: "Walk" }], done: ["stretch", "read"] },
	{ id: "opens", kind: "system", icon: "circle-check", text: "Clicking the widget opens the tracker" },
];
const NOTE_IDS = note.map((item) => item.id);
const onNote = { head: "", rail: { active: "Daily note" } };
const onTracker = { head: "Habits", rail: { active: "Habits" } };

export default {
	name: "widget",
	label: "Making a widget in Helenite by asking for it",
	head: "Habits",
	rail: { title: "Vault", items: ["Daily note", "Habits"], active: "Habits" },
	steps: [
		{ ms: 1600, caption: "A habit tracker in a tab", add: [tracker] },
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Give me a small widget of today's habits for the side panel" }, { caption: "Ask for a widget" }),
		{ ms: 2400, caption: "The agent adds a second view", remove: ["app"], add: [{ id: "code", kind: "code", title: "Apps/Habits/app.md", text: CODE }] },
		{
			ms: 2400,
			caption: "It opens in the side panel",
			remove: ["ask", "code"],
			add: [
				{ id: "added", kind: "system", icon: "circle-check", text: "Added a widget view to app.md" },
				{ id: "side", kind: "sidepanel", title: "Today", text: "2 of 3 done", note: "Side panel, Small" },
			],
		},
		{ ms: 2600, caption: "And in a daily note, Medium", ...onNote, remove: ["added"], add: note.slice(0, 2) },
		{ ms: 1400, caption: "A click on it opens the tracker", add: note.slice(2), set: { side: { clicked: true } } },
		{ ms: 1600, ...onTracker, remove: NOTE_IDS, add: [tracker] },
		{ ms: 900, ...onNote, remove: ["app"], add: note, set: { side: { clicked: false } } },
		{ ms: 3600, caption: "A widget, made by asking", accent: "orange" },
	],
};
