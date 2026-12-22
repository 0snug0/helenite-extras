// Building an app: a request, the code that reads the notes, and the app open as a tab.
import { typeIn } from "../frame.js";

const CODE = 'const { notes } = useNotes({ from: "Books" });\n\nreturn notes.map((note) => <Row note={note} />);';
const BOOKS = [
	{ title: "The Quiet Orchard", meta: "Books/", status: { text: "Reading", tone: "accent" } },
	{ title: "A Year of Small Boats", meta: "Books/", status: { text: "Next" } },
	{ title: "Field Notes on Moss", meta: "Books/", status: { text: "Done", tone: "success" } },
];

export default {
	name: "build",
	label: "Building an app in Helenite",
	title: "An app from your notes",
	subtitle: "Describe it, and an agent builds it",
	head: "New app",
	rail: { title: "Apps", items: ["Home", "Habits"], active: null },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Make a reading list from my Books notes" }, { caption: "Describe the app you want" }),
		{ ms: 1200, add: [{ id: "scan", kind: "system", icon: "folder-search", text: "Found 3 notes in Books" }] },
		{ ms: 2400, caption: "An agent writes the app", add: [{ id: "code", kind: "code", title: "Apps/Reading list/src/App.jsx", text: CODE }] },
		{ ms: 1300, add: [{ id: "made", kind: "system", icon: "circle-check", text: "Built Reading list" }] },
		{
			ms: 3200,
			caption: "Open it as a tab, next to your notes",
			head: "Reading list",
			rail: { items: ["Home", "Habits", "Reading list"], active: "Reading list" },
			remove: ["ask", "scan", "code", "made"],
			add: [{ id: "app", kind: "app", title: "Reading list", icon: "book-open", rows: BOOKS }],
		},
	],
};
