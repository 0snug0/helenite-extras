// The docs renderer (create-helenite's app-docs template) over a small made-up site, at each width and in both
// layouts: A (tabs in the bar, one tab's contents beside the page) and B (no tabs, the whole contents in one sidebar).
// Also search and heading jumps as steps of the route, and a component the app adds (`<Demo>`).
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import Docs, { FORMATS } from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";
import { navigationOf, pagesOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const LONG = "A page whose title is long enough to need more than one line in any narrow pane there is";

const navigation = navigationOf({
	name: "Sample Docs",
	navigation: { tabs: [
		{ tab: "Guides", short: "G", groups: [{ group: "Start", pages: ["guides/index", "guides/a"] }, { group: "More", pages: ["guides/b", { group: "Deep", pages: ["guides/c"] }] }] },
		{ tab: "API", groups: [{ group: "Ref", pages: ["api/index"] }] },
	] },
});
const heads = { "guides/a": [{ id: "one", text: "One", level: 2 }, { id: "two", text: "Two", level: 2 }, { id: "two-b", text: "Two B", level: 3 }], "guides/b": [{ id: "only", text: "Only", level: 2 }] };
const pageOf = (path) => {
	const headings = heads[path] ?? [];
	const Content = ({ components }) => (
		<>
			<p>Words of {path}. <components.a href="#two">To two</components.a> <components.a href="/guides/a#two-b">Deep link</components.a></p>
			{headings.map((h) => (h.level === 2 ? <h2 id={h.id}>{h.text}</h2> : <h3 id={h.id}>{h.text}</h3>))}
			{path === "api/index" && components.Demo ? <components.Demo name="agent" /> : null}
		</>
	);
	return { path, title: path === "guides/c" ? LONG : `Title ${path}`, description: "", headings, Content };
};
// The build's index, as vite.docs-index.mjs makes it: the text before any heading, then one section per heading.
const sectionsOf = (p) => [{ id: "", heading: "", text: `Words of ${p.path}` }, ...p.headings.map((h) => ({ id: h.id, heading: h.text, text: h.id === "two" ? "A zebra lives here." : "" }))];
const pages = pagesOf(navigation).map(pageOf).map((p) => ({ ...p, sections: sectionsOf(p), linkedFrom: [] }));
const site = { navigation, pages, redirects: {} };

let root = null;
afterEach(() => { if (root) { render(null, root); root.remove(); root = null; } });

/** Draws the docs with a route that `go` changes, as the app's useRoute does; `calls` is every `go`. */
async function draw({ format = "full", route = {}, ...props } = {}) {
	const calls = [];
	root = document.createElement("div");
	document.body.appendChild(root);
	const state = { route };
	const show = () => render(<Docs api={{ workspace: {} }} site={props.site ?? site} route={state.route} go={go} format={format} {...props} />, root);
	function go(next, o) { calls.push(o?.replace ? { ...next, replace: true } : next); state.route = next; show(); }
	show();
	await flush();
	// `walk`: the tab's Back or Forward, which hands the app a route without the app asking for it.
	return { calls, walk: async (next) => { state.route = next; show(); await flush(); } };
}
const $ = (sel) => root.querySelector(sel);
const $$ = (sel) => [...root.querySelectorAll(sel)];
const texts = (sel) => $$(sel).map((e) => e.textContent.trim());
const click = async (el) => { el.click(); await flush(); };
const title = () => $(".hdocs-page .hel-card-title")?.textContent;
const tocRow = (scope, text) => $$(`${scope} .hel-toc-item`).find((b) => b.textContent.trim() === text);
const shown = (scope) => $$(`${scope} .hel-toc-list > li`).filter((li) => !li.hidden).map((li) => li.textContent.trim());
/** Types into a search box and waits out its delay. */
async function type(input, text) {
	input.value = text;
	input.dispatchEvent(new Event("input", { bubbles: true }));
	await new Promise((r) => setTimeout(r, 160));
	await flush();
}
const tools = [{ icon: "columns-2", label: "Compare layout", pressed: false, onClick: () => {} }];

describe("docs layout A", () => {
	it("has the widths the design names", () => {
		expect(FORMATS).toEqual({ narrow: 0, medium: 480, wide: 760, full: 1040 });
	});

	it("draws three columns when wide: the tab's contents, the page under its breadcrumbs, On this page", async () => {
		await draw({ route: { page: "guides/a" } });
		expect($(".hdocs-bar .hdocs-name").textContent).toBe("Sample Docs");
		expect(texts(".hdocs-bar .hel-tab")).toEqual(["Guides", "API"]);
		expect($(".hdocs-bar .hdocs-search").title).toBe("Search docs (/)");
		expect($(".hdocs-nav .hel-toc-title").textContent).toBe("Guides");
		expect(shown(".hdocs-nav")).toEqual(["Start", "Title guides/index", "Title guides/a", "More", "Title guides/b", "Deep", LONG]);
		expect(texts(".hdocs-crumbs .hel-breadcrumbs-text")).toEqual(["Guides", "Start", "Title guides/a"]);
		expect($(".hdocs-otp.is-panel .hel-toc-title").textContent).toBe("On this page");
		expect(texts(".hdocs-otp .hel-toc-item")).toEqual(["One", "Two", "Two B"]);
		expect($(".hdocs-otp .hel-toc-item.is-active").textContent).toBe("One");
		// Order in the pane: contents, page, on this page.
		expect([...$(".hdocs-layout").children].map((c) => c.className.split(" ")[0])).toEqual(["hdocs-nav", "hdocs-page", "hdocs-otp"]);
	});

	it("folds a group of the contents, and keeps the one the open page is in open", async () => {
		await draw({ route: { page: "guides/a" } });
		await click(tocRow(".hdocs-nav", "More"));
		expect(shown(".hdocs-nav")).toEqual(["Start", "Title guides/index", "Title guides/a", "More"]);
		await click(tocRow(".hdocs-nav", "Start"));
		expect(shown(".hdocs-nav")).toContain("Title guides/a");
	});

	it("hides On this page for a page with fewer than two headings", async () => {
		await draw({ route: { page: "guides/b" } });
		expect($(".hdocs-otp")).toBeNull();
		expect(title()).toBe("Title guides/b");
	});

	it("turns On this page into ticks from 480 to 1040, and uses a tab's short name", async () => {
		for (const format of ["wide", "medium"]) {
			await draw({ format, route: { page: "guides/a" } });
			expect($(".hdocs-otp.is-ticks .hel-toc.is-ticks"), format).not.toBeNull();
			expect($$(".hdocs-otp .hel-toc-tick").length).toBe(3);
			render(null, root); root.remove(); root = null;
		}
		await draw({ format: "wide", route: { page: "guides/a" } });
		expect(texts(".hdocs-bar .hel-tab")).toEqual(["G", "API"]);
		expect($(".hdocs-nav")).not.toBeNull();
	});

	it("in a narrow pane shows a bar of the contents button and search, and On this page folded above the page", async () => {
		const { calls } = await draw({ format: "narrow", route: { page: "guides/a" } });
		expect($$(".hdocs-bar .hel-tab").length).toBe(0);
		expect($(".hdocs-bar .hdocs-name")).toBeNull();
		expect($$(".hdocs-bar > *").map((e) => e.getAttribute("aria-label") ?? e.title)).toEqual(["Contents", "Search docs (/)"]);
		expect($(".hdocs-nav")).toBeNull();
		const fold = $(".hdocs-otp.is-fold .hel-toc");
		expect(fold.classList.contains("is-collapsed")).toBe(true);
		expect($(".hdocs-layout").firstElementChild.classList.contains("hdocs-otp")).toBe(true);
		// The contents button opens the whole docs, each tab a group, the open page's groups unfolded.
		await click($('.hdocs-bar [aria-label="Contents"]'));
		expect($('.hdocs-bar [aria-label="Contents"]').getAttribute("aria-pressed")).toBe("true");
		expect(shown(".hdocs-nav")).toEqual(["Guides", "Start", "Title guides/index", "Title guides/a", "More", "API"]);
		await click(tocRow(".hdocs-nav", "API"));
		await click(tocRow(".hdocs-nav", "Title api/index"));
		expect(calls.at(-1)).toEqual({ page: "api/index" });
		expect($(".hdocs-nav")).toBeNull();
		expect(title()).toBe("Title api/index");
	});

	it("says when a page is not in the docs, under the bar alone", async () => {
		const { calls } = await draw({ route: { page: "nope" } });
		expect($(".hel-empty").textContent).toContain("This page is not in the docs.");
		expect($(".hdocs-nav")).toBeNull();
		expect($(".hdocs-bar")).not.toBeNull();
		await click($$("button").find((b) => b.textContent.trim() === "Go to the first page"));
		expect(calls.at(-1)).toEqual({ page: "guides/index" });
	});

	it("says when there are no pages", async () => {
		await draw({ site: { navigation: navigationOf({ navigation: { pages: [] } }), pages: [], redirects: {} } });
		expect(root.textContent).toContain("No pages yet. Add one to docs.json.");
	});
});

describe("docs layout B", () => {
	it("has no bar and no tabs when wide: the name, the tools and search head one sidebar of the whole docs", async () => {
		await draw({ layout: "b", tools, route: { page: "guides/c", layout: "b" } });
		expect($(".hdocs-bar")).toBeNull();
		expect($$(".hel-tab").length).toBe(0);
		expect($(".hdocs-app").classList.contains("is-layout-b")).toBe(true);
		expect($(".hdocs-nav .hdocs-side-head .hdocs-name").textContent).toBe("Sample Docs");
		expect($('.hdocs-nav .hdocs-side-head [aria-label="Compare layout"]')).not.toBeNull();
		expect($(".hdocs-nav .hdocs-search .hel-search")).not.toBeNull();
		expect($(".hdocs-nav .hel-toc-title").textContent).toBe("Contents");
		expect(shown(".hdocs-nav")).toEqual(["Guides", "Start", "More", "Title guides/b", "Deep", LONG, "API"]);
		expect(texts(".hdocs-crumbs .hel-breadcrumbs-text")).toEqual(["Guides", "More", "Deep", LONG]);
	});

	it("keeps layout=b in the route from page to page, in a heading jump and from search", async () => {
		const { calls } = await draw({ layout: "b", tools, route: { page: "guides/a", layout: "b" } });
		await click($(".hdocs-next"));
		expect(calls.at(-1)).toEqual({ layout: "b", page: "guides/b" });
		await click(tocRow(".hdocs-nav", "Title guides/a"));
		await click(tocRow(".hdocs-otp", "Two"));
		expect(calls.at(-1)).toEqual({ layout: "b", page: "guides/a", at: "two" });
		await click($(".hdocs-crumbs .hel-breadcrumbs-link"));
		expect(calls.at(-1)).toEqual({ layout: "b", page: "guides/index" });
		await type($(".hdocs-nav .hel-search"), "zebra");
		expect(calls.at(-1)).toEqual({ layout: "b", page: "guides/index", q: "zebra" });
		await click($(".hdocs-results .hel-list-row"));
		expect(calls.at(-1)).toEqual({ layout: "b", page: "guides/a", at: "two" });
	});

	it("in a narrow pane shows the same bar as A, with the tools after search", async () => {
		await draw({ layout: "b", tools, format: "narrow", route: { page: "guides/a", layout: "b" } });
		expect($$(".hdocs-bar > *").map((e) => e.getAttribute("aria-label") ?? e.title)).toEqual(["Contents", "Search docs (/)", "Compare layout"]);
		expect($(".hdocs-nav")).toBeNull();
	});
});

describe("docs headings and search", () => {
	it("makes a heading a step of the route: On this page, a #link and a link to another page's heading", async () => {
		const { calls } = await draw({ route: { page: "guides/a" } });
		await click(tocRow(".hdocs-otp", "Two B"));
		expect(calls.at(-1)).toEqual({ page: "guides/a", at: "two-b" });
		expect($(".hdocs-otp .hel-toc-item.is-active").textContent).toBe("Two B");
		await click($$(".hdocs-page a").find((a) => a.textContent === "To two"));
		expect(calls.at(-1)).toEqual({ page: "guides/a", at: "two" });
		await click($(".hdocs-next"));
		expect(calls.at(-1)).toEqual({ page: "guides/b" });
		await click($$(".hdocs-page a").find((a) => a.textContent === "Deep link"));
		expect(calls.at(-1)).toEqual({ page: "guides/a", at: "two-b" });
		expect($(".hdocs-page h3#two-b").textContent).toBe("Two B");
	});

	it("ignores a heading the page does not have", async () => {
		await draw({ route: { page: "guides/a", at: "gone" } });
		expect(title()).toBe("Title guides/a");
		expect($(".hdocs-otp .hel-toc-item.is-active").textContent).toBe("One");
	});

	it("searches titles, headings and text: the results take the page's place, a pick opens its heading; `/` focuses the box", async () => {
		const { calls } = await draw({ route: { page: "guides/index" } });
		const input = $(".hdocs-bar .hel-search");
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
		expect(document.activeElement).toBe(input);
		await type(input, "zebra");
		expect(calls.at(-1)).toEqual({ page: "guides/index", q: "zebra" });
		expect($(".hdocs-page")).toBeNull();
		expect($(".hdocs-otp")).toBeNull();
		expect(texts(".hdocs-results .hel-list-row-title")).toEqual(["Title guides/a › Two"]);
		expect(texts(".hdocs-results .hel-list-row-meta")).toEqual(["G"]);
		await type(input, "quokka");
		expect(calls.at(-1)).toEqual({ page: "guides/index", q: "quokka", replace: true });
		expect($(".hdocs-results .hel-empty").textContent).toBe("No pages match “quokka”. Try fewer words.");
		await type(input, "zebra");
		await click($(".hdocs-results .hel-list-row"));
		expect(calls.at(-1)).toEqual({ page: "guides/a", at: "two" });
		expect(title()).toBe("Title guides/a");
		// Typing "/" into a text box is text, not the shortcut.
		input.blur();
		const field = document.body.appendChild(document.createElement("input"));
		field.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
		expect(document.activeElement).not.toBe(input);
		field.remove();
	});

	it("draws a component the app adds, and a long title whole", async () => {
		const Demo = ({ name }) => <figure class="product-demo" data-demo={name} />;
		await draw({ route: { page: "api/index" }, components: { Demo } });
		expect($(".hdocs-page .product-demo").dataset.demo).toBe("agent");
		render(null, root); root.remove(); root = null;
		await draw({ format: "narrow", route: { page: "guides/c" } });
		expect(title()).toBe(LONG);
		expect($(".hdocs-crumbs .hel-breadcrumbs-current").title).toBe(LONG);
	});
});
