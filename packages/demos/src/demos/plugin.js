// A plugin made from a sentence: the request, the one question the agent asks, a few lines of the plugin, the reload
// with no restart, and the side panel it adds, counting three notes.
import { typeIn } from "../frame.js";

const CODE = 'this.registerView("word-count", (leaf) =>\n  new CountView(leaf));';
const COUNTS = [
	{ title: "Trip", status: { text: "120" } },
	{ title: "Recipes", status: { text: "340" } },
	{ title: "Garden", status: { text: "85" } },
];

export default {
	name: "plugin",
	label: "Making a Helenite plugin from a sentence",
	rail: { title: "Vault", items: ["Trip", "Recipes", "Garden"], active: null },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Add a button that counts the words in this folder" }, { caption: "Say what you want", ms: 220, rest: 1200 }),
		{ ms: 2600, caption: "The agent asks one question", add: [{ id: "where", kind: "question", title: "Where should it go?", options: ["Side panel", "Status line"] }] },
		{ ms: 1400, remove: ["where"], add: [{ id: "picked", kind: "system", icon: "bot", text: "Side panel picked" }] },
		{ ms: 2800, caption: "It writes the plugin", add: [{ id: "code", kind: "code", title: "main.ts", text: CODE }] },
		{ ms: 2000, caption: "Reloaded, with no restart", add: [{ id: "reloaded", kind: "system", icon: "circle-check", text: "Plugin reloaded" }] },
		{ ms: 2800, caption: "The button is in Helenite", add: [{ id: "side", kind: "sidepanel", title: "Word count", rows: COUNTS, button: "Count again" }] },
		{ ms: 3600, caption: "Your workspace, your tools" },
	],
};
