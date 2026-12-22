// Your own colour: a request, the CSS snippet the agent writes, and the workspace recoloured three times. The
// numbers in the code card are the ones demos.css draws each `accent` with.
import { typeIn } from "../frame.js";

const snippet = (light, dark) => `.theme-light {\n  ${light} }\n.theme-dark {\n  ${dark} }`;
const hsl = (h, s, l) => `--accent-h: ${h}; --accent-s: ${s}%; --accent-l: ${l}%;`;
export const SNIPPETS = {
	violet: snippet(hsl(262, 60, 55), hsl(262, 70, 70)),
	teal: snippet(hsl(175, 70, 32), hsl(175, 60, 55)),
	rose: snippet(hsl(345, 65, 50), hsl(345, 70, 70)),
};

export default {
	name: "theme",
	label: "Recolouring the Helenite workspace",
	rail: { title: "Vault", items: ["Weekend plan", "Route"], active: "Weekend plan" },
	steps: [
		{
			ms: 1400,
			caption: "A workspace in its starting colour",
			add: [
				{ id: "title", kind: "heading", text: "Weekend plan" },
				{ id: "todo", kind: "checks", label: "To do", options: [{ id: "lunch", text: "Pack lunch" }], done: ["lunch"] },
				{ id: "route", kind: "text", text: "See ", link: "Route", after: " for the way." },
				{ id: "add", kind: "button", text: "Add task" },
			],
		},
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Make the accent colour violet" }, { caption: "Ask for a colour" }),
		{ ms: 2200, caption: "The agent writes a snippet", remove: ["ask"], add: [{ id: "code", kind: "code", title: "accent.css", text: SNIPPETS.violet }] },
		{ ms: 2400, caption: "Three numbers, any colour", accent: "violet", add: [{ id: "on", kind: "system", icon: "circle-check", text: "Snippet on in Settings, This project, Appearance" }] },
		{ ms: 2000, accent: "teal", set: { code: { text: SNIPPETS.teal } } },
		{ ms: 4400, accent: "rose", set: { code: { text: SNIPPETS.rose } } },
	],
};
