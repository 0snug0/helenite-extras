// "New in the docs": what counts as new (news.mjs, no DOM).
import { describe, expect, it } from "vitest";
import { compare, firstSentence, markAll, markRead, mergeSeen, readSeen, seenAll, sinceText } from "../../create-helenite/templates/app-docs/src/docs/news.mjs";
import { navigationOf, pagesOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";

const page = (path, headings = [], extra = {}) => ({
	path, title: path.toUpperCase(), description: "",
	headings: headings.map((text) => ({ id: text.toLowerCase().replace(/ /g, "-"), text, level: 2 })),
	sections: headings.map((text) => ({ id: text.toLowerCase().replace(/ /g, "-"), heading: text, text: `About ${text}. And more.` })),
	...extra,
});
const nav = navigationOf({ navigation: { tabs: [{ tab: "Write", pages: ["a", "b"] }, { tab: "Ship", pages: ["c"] }] } });
const siteOf = (pages, redirects = {}) => ({ navigation: nav, pages, redirects });
const before = siteOf([page("a", ["One"]), page("c", ["Old"])]);
const seen = seenAll(before, 1000);
const items = (site, was = seen) => compare(site, was).tabs.flatMap((t) => t.items.map((i) => `${t.title}:${i.page}#${i.at}`));

describe("compare", () => {
	it("finds nothing when nothing was added, or nothing is known", () => {
		expect(compare(before, seen).count).toBe(0);
		expect(compare(before, null).count).toBe(0);
	});

	it("lists new headings and new pages by tab, each with its first sentence", () => {
		const site = siteOf([page("a", ["One", "Two"]), page("b", ["Three"], { description: "A new page." }), page("c", ["Old", "New one"])]);
		const found = compare(site, seen);
		expect(found.count).toBe(3);
		expect([...found.paths]).toEqual(["a", "b", "c"]);
		expect(items(site)).toEqual(["Write:a#two", "Write:b#", "Ship:c#new-one"]);
		expect(found.tabs[0].items).toMatchObject([{ title: "Two", meta: "A", sub: "About Two." }, { title: "B", meta: "New page", sub: "A new page." }]);
	});

	it("never counts Open it, Settings, Limits or Related", () => {
		expect(items(siteOf([page("a", ["One", "Open it", "Settings", "Limits", "Related"]), page("c", ["Old"])]))).toEqual([]);
	});

	it("keeps what was seen under a moved page's old path", () => {
		const moved = siteOf([page("b", ["One", "Two"]), page("c", ["Old"])], { a: "older", older: "b" });
		expect(items(moved)).toEqual(["Write:b#two"]);
		expect(markRead(moved, seen, "b", 2000).pages.b).toEqual(["one", "two"]);
	});
});

describe("what was seen", () => {
	const site = siteOf([page("a", ["One", "Two"]), page("c", ["Old", "New one"])]);

	it("takes a page's items off once it is opened, and dates the catching up", () => {
		const first = markRead(site, seen, "a", 2000);
		expect(items(site, first)).toEqual(["Ship:c#new-one"]);
		expect(first.since).toBe(1000);
		expect(markRead(site, first, "a", 3000)).toBe(first);
		expect(markRead(site, first, "c", 3000).since).toBe(3000);
	});

	it("marks all as read", () => {
		const all = markAll(site, seen, 4000);
		expect([compare(site, all).count, all.since]).toEqual([0, 4000]);
	});

	it("merges two tabs' writes and refuses a value that is not one", () => {
		expect(mergeSeen({ since: 5, pages: { a: ["one"] } }, { since: 3, pages: { a: ["two"] } })).toEqual({ since: 5, pages: { a: ["one", "two"] } });
		for (const bad of [undefined, null, "x", {}, { pages: [] }]) expect(readSeen(bad)).toBeNull();
		expect(pagesOf(nav)).toEqual(["a", "b", "c"]);
	});

	it("writes a date and a first sentence", () => {
		const day = new Date(2026, 11, 24).getTime();
		expect(sinceText(day, day)).toBe("24 December");
		expect(sinceText(day, new Date(2027, 0, 2).getTime())).toBe("24 December 2026");
		expect(firstSentence("Version 1.2 is here. More.")).toBe("Version 1.2 is here.");
		expect(firstSentence("No stop")).toBe("No stop");
	});
});
