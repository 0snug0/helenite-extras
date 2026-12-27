// Chores and bills, filmed as a video: a household tracker asked for, a chore ticked, the water bill paid (Late turns
// to Paid), then the same page built for the web so the family can open it.
import { typeIn } from "../frame.js";

const CHORES = [{ id: "bins", text: "Bins out, Leo" }, { id: "cat", text: "Feed the cat, Mia" }, { id: "laundry", text: "Laundry, Dad" }];
const bill = (title, text, tone) => ({ title, icon: null, status: { text, tone } });
const bills = (water) => [bill("Electricity", "Due Fri", "warning"), bill("Internet", "Paid", "success"), water];
const LATE = bills(bill("Water", "Late", "danger"));
const PAID = bills(bill("Water", "Paid", "success"));
const DONE = ["bins", "cat"];
const ALL = CHORES.map((chore) => chore.id);

export default {
	name: "chores",
	label: "Keeping track of a household's chores and bills, then sharing it as a web page",
	title: "The house, on one page",
	subtitle: "Chores and bills the family can see",
	rail: { title: "Project", items: ["Chores", "Bills"], active: "Chores" },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Make a tracker for chores and bills" }, { caption: "Ask for a chore and bill tracker", ms: 260, rest: 1400 }),
		{ ms: 2200, caption: "The agent builds it", add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built the Chores tracker" }] },
		{
			ms: 3200,
			caption: "Chores and bills, side by side",
			remove: ["ask", "made"],
			add: [
				{ id: "week", kind: "heading", text: "Home this week" },
				{ id: "chores", kind: "widget", title: "Chores", options: CHORES, done: DONE },
				{ id: "bills", kind: "app", title: "Bills", rows: LATE },
			],
		},
		{ ms: 2800, caption: "Tick a chore when it is done", set: { chores: { done: ALL } } },
		{ ms: 3200, caption: "Pay the water bill, Late turns to Paid", set: { bills: { rows: PAID } } },
		...typeIn({ id: "share", kind: "message", side: "end", text: "Put this on a web page" }, { caption: "Ask for a web page", ms: 260, rest: 1200 }),
		{ ms: 3200, caption: "Share it as a web page for the family", remove: ["share", "week", "chores", "bills"], add: [{ id: "web", kind: "browser", url: "ourhome.example", list: { title: "Chores", options: CHORES, done: ALL }, bills: { title: "Bills", rows: PAID } }] },
		{ ms: 3200, caption: "The house, on one page" },
	],
};
