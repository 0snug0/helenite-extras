// An agent session: a request in plain words, a question to answer, and the work done in the vault.
import { typeIn } from "../frame.js";

const AGENT = { author: "Agent", icon: "bot" };

export default {
	name: "agent",
	label: "An agent session in Helenite",
	head: "Plan.md · agent session",
	rail: { title: "Vault", items: ["Ideas.md", "Plan.md", "Chats"], active: "Plan.md" },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Add a reading list app" }, { caption: "Ask in plain words" }),
		{ ms: 1200, add: [{ id: "read", kind: "system", icon: "file-text", text: "Read Plan.md" }] },
		{ ms: 2400, caption: "Agent asks, you pick", add: [{ id: "which", kind: "question", title: "Which view first?", options: ["List", "Board"] }] },
		{ ms: 1300, remove: ["which"], add: [{ id: "pick", kind: "message", side: "end", text: "List" }] },
		{ ms: 1600, caption: "It works in your vault", add: [{ id: "build", kind: "message", ...AGENT, text: "Building a list view from your notes." }] },
		{ ms: 1300, add: [{ id: "made", kind: "system", icon: "circle-check", text: "Created Apps/Reading list" }] },
		{ ms: 2800, caption: "Done, and the session is saved as a note", rail: { items: ["Ideas.md", "Plan.md", "Chats", "Apps"] }, add: [{ id: "done", kind: "message", ...AGENT, grouped: true, text: "The app is ready. Open it from Apps." }] },
	],
};
