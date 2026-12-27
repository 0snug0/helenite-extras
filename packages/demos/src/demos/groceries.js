// Groceries, filmed as a video: the week's dinners, a button asked for that makes the grocery list, the one question
// the agent asks, and the side panel where the list appears and gets ticked.
import { typeIn } from "../frame.js";

const DINNERS = ["Monday: tacos", "Tuesday: tomato soup", "Wednesday: chicken rice bowl", "Thursday: pasta"].map((title) => ({ title, icon: null }));
const WEEK = { id: "dinners", kind: "app", title: "Dinners this week", rows: DINNERS };
const ITEMS = ["Tortillas", "Tomatoes", "Chicken", "Rice", "Pasta"].map((text) => ({ id: text.toLowerCase(), text }));
const tick = (...done) => ({ ms: 1200, set: { list: { done } } });

export default {
	name: "groceries",
	label: "Making a grocery list from the week's dinners",
	title: "Shopping, already done",
	subtitle: "A grocery list from the week's dinners",
	rail: { title: "Project", items: ["Meals", "Recipes"], active: "Meals" },
	steps: [
		{ ms: 2600, caption: "Plan the week's dinners", add: [WEEK] },
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Add a button that makes my grocery list" }, { caption: "Ask for a grocery list button", ms: 260, rest: 1400 }),
		{ ms: 2800, caption: "The agent asks one question", remove: ["dinners"], add: [{ id: "where", kind: "question", title: "Side panel or note?", options: ["Side panel", "Note"] }] },
		{ ms: 1600, remove: ["where"], add: [{ id: "picked", kind: "system", icon: "bot", text: "Side panel picked" }] },
		{ ms: 2000, caption: "It writes the plugin and reloads", add: [{ id: "reloaded", kind: "system", icon: "circle-check", text: "Plugin reloaded" }] },
		{
			ms: 3200,
			caption: "A plugin turns meals into a list",
			remove: ["ask", "picked", "reloaded"],
			add: [WEEK, { id: "list", kind: "sidepanel", title: "Groceries", options: ITEMS, done: [], button: "Copy list" }],
		},
		{ ...tick("tortillas"), caption: "Tick things off as you shop" },
		tick("tortillas", "tomatoes"),
		tick("tortillas", "tomatoes", "chicken"),
		tick("tortillas", "tomatoes", "chicken", "rice"),
		{ ms: 3000, caption: "Shopping, already done", set: { list: { done: ITEMS.map((item) => item.id) } } },
	],
};
