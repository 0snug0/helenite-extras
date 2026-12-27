// Writing notes: a note is typed, a task ticked, another note linked.
import { typeIn } from "../frame.js";

export default {
	name: "write",
	label: "Writing a note in Helenite",
	head: "Ideas.md",
	rail: { title: "Project", items: ["Ideas.md", "Plan.md", "Reading.md"], active: "Ideas.md" },
	steps: [
		...typeIn({ id: "title", kind: "heading", text: "Weekend ideas" }, { caption: "Write in plain markdown", rest: 500 }),
		...typeIn({ id: "intro", kind: "text", text: "Walk the lake trail, then lunch by the water." }),
		{ ms: 1100, caption: "Lists you can tick", add: [{ id: "todo", kind: "checks", label: "To do", options: [{ id: "lunch", text: "Pack lunch" }, { id: "camera", text: "Charge the camera" }], done: [] }] },
		{ ms: 1100, set: { todo: { done: ["lunch"] } } },
		{ ms: 1500, caption: "Link notes together", add: [{ id: "link", kind: "text", text: "See ", link: "Plan", after: " for the route." }] },
		{ ms: 1500, caption: "Tag them to find them later", add: [{ id: "tags", kind: "chips", items: ["weekend", "outdoors"] }] },
		{ ms: 2600, caption: "Every note is a file in your project" },
	],
};
