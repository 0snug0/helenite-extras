// The work queue: a ticket is filed, an agent takes it, asks, and the change is merged.
const LANES = [{ id: "next", title: "Up next" }, { id: "doing", title: "Doing" }, { id: "done", title: "Done" }];

export default {
	name: "queue",
	label: "The work queue in Helenite",
	head: "Work queue",
	rail: { title: "Queue", items: ["Board", "Needs you", "Done"], active: "Board" },
	steps: [
		{
			ms: 1400,
			caption: "Tickets wait in a queue",
			add: [
				{ id: "board", kind: "board", label: "Work queue", lanes: LANES },
				{ id: "tags", kind: "ticket", lane: "next", title: "Tidy the tag list" },
				{ id: "import", kind: "ticket", lane: "done", title: "Fix the import", chip: { text: "Merged", tone: "success", icon: "git-merge" } },
			],
		},
		{ ms: 1600, caption: "File one in a sentence", add: [{ id: "reading", kind: "ticket", lane: "next", title: "Add a reading list app" }] },
		{ ms: 1900, caption: "An agent picks it up", set: { reading: { lane: "doing", chip: { text: "Working", tone: "accent", icon: "bot" } } } },
		{ ms: 2000, caption: "It asks when it needs you", rail: { active: "Needs you" }, set: { reading: { tone: "warning", chip: { text: "Needs you", tone: "warning", icon: "circle-help" } } } },
		{ ms: 1700, rail: { active: "Board" }, set: { reading: { tone: "default", chip: { text: "Checking", tone: "accent", icon: "loader-circle" } } } },
		{ ms: 2800, caption: "Checked, merged, done", set: { reading: { lane: "done", chip: { text: "Merged", tone: "success", icon: "git-merge" } } } },
	],
};
