// Recipes, filmed as a video: dinner asked for from what is in the fridge, the recipe the agent writes, its ingredients
// ticked off, the meal counted under "Cooked lately", and the accent turning orange.
import { typeIn } from "../frame.js";

const INGREDIENTS = [{ id: "chicken", text: "Chicken thighs" }, { id: "rice", text: "Rice" }, { id: "broccoli", text: "Broccoli" }];
const times = (title, count) => ({ title, icon: null, status: { text: count === 1 ? "1 time" : `${count} times`, tone: count > 1 ? "success" : undefined } });
const cooked = (bowls) => [times("Chicken rice bowl", bowls), times("Tomato soup", 1)];
const tick = (done) => ({ ms: 1400, set: { ingredients: { done } } });

export default {
	name: "recipes",
	label: "Asking Helenite for a recipe and keeping track of what was cooked",
	title: "Dinner, sorted",
	subtitle: "Make a recipe and keep track of it",
	rail: { title: "Project", items: ["Recipes", "Cooked"], active: "Recipes" },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Dinner from chicken, rice and broccoli?" }, { caption: "Ask for dinner with what you have", ms: 260, rest: 1200 }),
		{ ms: 2200, caption: "The agent writes the recipe", add: [{ id: "wrote", kind: "system", icon: "circle-check", text: "Saved Chicken rice bowl to Recipes" }] },
		{
			ms: 2800,
			caption: "Saved as a note you can keep",
			remove: ["ask", "wrote"],
			add: [
				{ id: "name", kind: "heading", text: "Chicken rice bowl" },
				{ id: "facts", kind: "chips", items: [{ text: "25 min", tone: "accent" }, { text: "4 people" }] },
				{ id: "ingredients", kind: "checks", label: "Ingredients", options: INGREDIENTS, done: [] },
			],
		},
		{ ...tick(["chicken"]), caption: "Tick ingredients as you cook" },
		tick(["chicken", "rice"]),
		{ ms: 2400, caption: "It keeps count of what you cook", add: [{ id: "cooked", kind: "app", title: "Cooked lately", rows: cooked(1) }] },
		{ ms: 2400, caption: "One more dinner, counted", set: { cooked: { rows: cooked(2) } } },
		{ ms: 2200, caption: "Make it your colour", accent: "orange" },
		{ ms: 3600, caption: "Cook it, tick it off, and it is tracked" },
	],
};
