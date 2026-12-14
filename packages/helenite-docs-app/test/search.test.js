// @vitest-environment node
// The docs' search (src/docs/search.js of the app-docs template): a pure ranking over the index the build makes, and
// the rows it hands to `ui.omnibox`.
import { describe, expect, it } from "vitest";
import { resultGroups, search, wordsOf } from "../../create-helenite/templates/app-docs/src/docs/search.js";

const index = [
	{ path: "start/quickstart", title: "Quickstart", description: "Five steps to a first note.", lead: "Install the app, then open a vault.", sections: [{ id: "install", text: "Install", level: 2, body: "Download it and run the agent once." }] },
	{ path: "agents/index", title: "Agents overview", description: "What an agent is.", lead: "An agent works in a session.", sections: [] },
	{ path: "agents/reusable", title: "Reusable agents", description: "Save an agent with what starts it.", lead: "Keep an agent for later.", sections: [{ id: "create-one", text: "Create one", level: 2, body: "Open the Agent manager." }, { id: "triggers", text: "Triggers", level: 2, body: "A schedule, a webhook or a file change starts it." }] },
	{ path: "agents/subagents", title: "Subagents and the inbox", description: "Hand work off.", lead: "A trigger can start a subagent.", sections: [{ id: "inbox", text: "The inbox", level: 2, body: "Results land here." }] },
	{ path: "reference/agent-note", title: "Agent note format", description: "The keys of an agent note.", lead: "", sections: [{ id: "keys", text: "Keys", level: 2, body: "trigger: schedule, every, model." }] },
	{ path: "reference/triggers", title: "Triggers", description: "Every trigger.", lead: "", sections: [] },
];
const site = { navigation: { tabs: [
	{ id: "start", title: "Start", groups: [{ title: "", entries: [{ page: "start/quickstart", level: 1 }] }] },
	{ id: "agents", title: "Agents", groups: [{ title: "", entries: [{ page: "agents/index", level: 1 }, { page: "agents/reusable", level: 1 }, { page: "agents/subagents", level: 1 }] }] },
	{ id: "reference", title: "Reference", groups: [{ title: "", entries: [{ page: "reference/agent-note", level: 1 }, { page: "reference/triggers", level: 1 }] }] },
] } };
const paths = (q, o) => search(index, q, o).map((h) => h.path);

describe("docs search", () => {
	it("ranks a word in the title first, then in a heading, then in the text", () => {
		expect(paths("trigger")).toEqual(["reference/triggers", "agents/reusable", "agents/subagents", "reference/agent-note"]);
		const hits = search(index, "trigger");
		expect(hits[0].section).toBeNull();
		expect(hits[1].section).toEqual({ id: "triggers", text: "Triggers" });
		expect(hits[2].section).toBeNull(); // found before the first heading
		expect(hits[3].section).toEqual({ id: "keys", text: "Keys" });
		expect(hits.map((h) => h.score)).toEqual([...hits.map((h) => h.score)].sort((a, b) => b - a));
	});

	it("puts the title that is the whole query before a longer one, and a word's start before its middle", () => {
		expect(paths("agents")[0]).toBe("agents/index"); // docs order among equal titles
		expect(paths("triggers")[0]).toBe("reference/triggers");
		expect(paths("start")).toEqual(["start/quickstart", "agents/reusable", "agents/subagents"]);
		expect(search(index, "start")[0].score).toBeLessThan(search(index, "quick")[0].score);
	});

	it("needs every word, wherever each is, and ignores case and punctuation", () => {
		expect(paths("reusable schedule")).toEqual(["agents/reusable"]);
		expect(search(index, "reusable schedule")[0].section).toEqual({ id: "triggers", text: "Triggers" });
		expect(paths("REUSABLE, Agents!")).toEqual(["agents/reusable"]);
		expect(paths("reusable sync")).toEqual([]);
		expect(wordsOf("  What's   new? ")).toEqual(["what", "s", "new"]);
	});

	it("answers nothing for an empty query, and no more than the limit", () => {
		expect(search(index, "   ")).toEqual([]);
		expect(search(index, "a").length).toBeGreaterThan(2);
		expect(search(index, "a", { limit: 2 }).length).toBe(2);
	});

	it("groups the rows by tab, best first, a heading as the row's meta", () => {
		const groups = resultGroups(search(index, "trigger"), site, "trigger");
		expect(groups.map((g) => g.title)).toEqual(["Reference", "Agents"]);
		expect(groups[0].rows.map((r) => r.title)).toEqual(["Triggers", "Agent note format"]);
		expect(groups[1].rows[0]).toEqual({ title: "Reusable agents", icon: "file-text", meta: "Triggers", path: "agents/reusable", section: "triggers" });
		expect(groups[1].rows[1].meta).toBeUndefined();
		// One tab: no group titles.
		const one = { navigation: { tabs: [site.navigation.tabs[1]] } };
		expect(resultGroups(search(index, "inbox"), one, "inbox")).toEqual([{ rows: [{ title: "Subagents and the inbox", icon: "file-text", path: "agents/subagents", section: "" }] }]);
	});

	it("says when no page matches", () => {
		expect(resultGroups([], site, " sync ")).toEqual([{ rows: [{ title: "No pages match “sync”", icon: "search", none: true }] }]);
	});
});
