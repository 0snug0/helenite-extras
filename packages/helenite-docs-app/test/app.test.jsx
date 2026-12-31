// Helenite Docs mounted in happy-dom with a fake api: the pages are docs/site's, in docs.json order; each page is a
// screen reported to the tab, so Back and Forward walk them; old embeds and a moved page still open; links route;
// search, "On this page" and "Linked from" work, and no link in docs/site leads nowhere.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import * as site from "docs:site";
import mount from "../src/main.jsx";
import { h, render } from "preact";
import { useState } from "preact/hooks";
import { indexSite, navigationOf, pagesOf, redirectsOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";
import Docs from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const docsDir = join(import.meta.dirname, "../../../docs/site");
const docsJson = JSON.parse(readFileSync(join(docsDir, "docs.json"), "utf8"));

function fakeApi({ params = {}, placement = "tab" } = {}) {
	const history = [];
	let at = -1;
	let navigate = null;
	const opened = [];
	const urls = [];
	const api = {
		view: {
			params, placement,
			page(p, { replace } = {}) {
				if (at >= 0 && JSON.stringify(history[at]) === JSON.stringify(p)) return;
				if (replace && at >= 0) history[at] = { ...p };
				else { history.splice(at + 1); history.push({ ...p }); at = history.length - 1; }
			},
			onNavigate(cb) { navigate = cb; return () => { navigate = null; }; },
		},
		workspace: { openApp: (id) => { opened.push(id); }, openUrl: (u) => { urls.push(u); }, openNote: () => {} },
		ui: { notice: () => {} },
	};
	const tab = {
		history, opened, urls,
		get current() { return history[at]; },
		async back() { at -= 1; navigate?.({ ...history[at] }); await flush(); },
		async forward() { at += 1; navigate?.({ ...history[at] }); await flush(); },
	};
	return { api, tab };
}

let cleanup = null;
let root = null;
afterEach(() => { cleanup?.(); root?.remove(); cleanup = null; });

async function open(opts) {
	const { api, tab } = fakeApi(opts);
	root = document.createElement("div");
	document.body.appendChild(root);
	cleanup = mount(root, api);
	await flush();
	return { api, tab };
}
const title = () => root.querySelector(".hdocs-page .hel-card-title")?.textContent;
const activeTab = () => root.querySelector(".hdocs-bar .hel-tab.is-active")?.dataset.tab;
const buttonNamed = (text) => [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const click = async (el) => { el.click(); await flush(); };
const rowTitled = (text) => [...root.querySelectorAll(".hel-list-row")].find((r) => r.querySelector(".hel-list-row-title").textContent === text);
const searchBox = () => root.querySelector(".hdocs-bar .hel-search");
/** Types into the search box and waits out its delay. */
async function type(text) {
	const box = searchBox();
	box.value = text;
	box.dispatchEvent(new Event("input", { bubbles: true }));
	await new Promise((r) => setTimeout(r, 160));
	await flush();
}
const pageOf = (path) => site.pages.find((p) => p.path === path);

describe("Helenite Docs", () => {
	it("lists the pages of docs.json, in its order, each with a title and a description", () => {
		expect(site.pages.map((p) => p.path)).toEqual(pagesOf(navigationOf(docsJson)));
		expect(site.navigation.tabs.map((t) => [t.id, t.title, t.short])).toEqual([
			["start", "Get started", "Start"], ["write", "Write", undefined], ["agents", "Agents", undefined], ["ship", "Plan and ship", "Ship"], ["build", "Build", undefined],
		]);
		expect(site.pages.length).toBe(88);
		for (const p of site.pages) {
			expect(p.title, p.path).toBeTruthy();
			expect(p.description, p.path).toBeTruthy();
		}
	});

	it("gives every page its parts: at least three headings, and text under them", () => {
		for (const p of site.pages) {
			expect(p.headings.length, p.path).toBeGreaterThanOrEqual(3);
			expect(p.sections.map((s) => s.text).join(" ").split(/\s+/).length, p.path).toBeGreaterThan(150);
			// A heading with nothing under it, unless its own sub-headings follow.
			const bare = p.headings.filter((x, i) => !p.sections.find((s) => s.id === x.id)?.text && !(p.headings[i + 1]?.level > x.level));
			expect(bare.map((x) => x.text), `${p.path}: empty sections`).toEqual([]);
		}
	});

	it("has no link to a page or a heading that is not there", () => {
		expect(indexSite(docsDir, pagesOf(navigationOf(docsJson)), redirectsOf(docsJson)).broken).toEqual([]);
	});

	it("opens on the first page: What Helenite is, with Why Helenite and a card per tab", async () => {
		await open();
		expect(title()).toBe("What Helenite is");
		expect(activeTab()).toBe("start");
		expect(root.textContent).toMatch(/Why Helenite/);
		expect(root.querySelectorAll(".hdocs-page .hel-column-grid .hel-card").length).toBe(5);
		expect(root.querySelector(".hdocs-nav .hel-toc-item.is-active").textContent).toBe("What Helenite is");
	});

	it("walks every page with Next, across tabs, and the last has no Next", async () => {
		await open();
		const seen = [title()];
		for (let i = 1; i < site.pages.length; i++) {
			await click(root.querySelector(".hdocs-next"));
			seen.push(title());
		}
		expect(seen).toEqual(site.pages.map((p) => p.title));
		expect(root.querySelector(".hdocs-next")).toBeNull();
		expect(root.querySelector(".hdocs-previous").textContent).toContain("Previous:");
	});

	it("reports every page so Back and Forward walk them", async () => {
		const { tab } = await open();
		await click(root.querySelector('.hel-toolbar [data-tab="agents"]'));
		await click([...root.querySelectorAll(".hdocs-nav .hel-toc-item")].find((b) => b.textContent === "Reusable agents"));
		expect(tab.history).toEqual([{}, { page: "agents/index" }, { page: "agents/reusable" }]);
		await tab.back();
		expect(title()).toBe("Overview");
		expect(activeTab()).toBe("agents");
		await tab.back();
		expect(activeTab()).toBe("start");
		await tab.forward();
		await tab.forward();
		expect(title()).toBe("Reusable agents");
	});

	it("opens an old page=<group> feature=<id> embed on the same page, under its new path", async () => {
		const { tab } = await open({ params: { page: "agents", feature: "reusable" } });
		expect(title()).toBe("Reusable agents");
		expect(tab.current).toEqual({ page: "agents/reusable" });
	});

	it("opens a group's overview from an old page=<group> link", async () => {
		await open({ params: { page: "build" } });
		expect(title()).toBe("Overview");
		expect(activeTab()).toBe("build");
	});

	it("opens a moved page from its old path (docs.json's redirects)", async () => {
		const { tab } = await open({ params: { page: "ship/local" } });
		expect(title()).toBe("Local models and speech");
		expect(activeTab()).toBe("agents");
		expect(tab.current).toEqual({ page: "agents/local" });
		cleanup(); root.remove(); cleanup = null;
		await open({ params: { page: "ship", feature: "local" } });
		expect(title()).toBe("Local models and speech");
	});

	it("says when a page is not in the docs, with a way to the first page", async () => {
		const { tab } = await open({ params: { page: "nope/gone" } });
		expect(root.querySelector(".hel-empty").textContent).toContain("This page is not in the docs.");
		await click(buttonNamed("Go to the first page"));
		expect(tab.current).toEqual({ page: "start/index" });
		expect(title()).toBe("What Helenite is");
	});

	it("follows links: a link to a page routes, and so does a card's Read more", async () => {
		const { tab } = await open();
		await click([...root.querySelectorAll(".hdocs-page a")].find((a) => a.textContent === "The build loop"));
		expect(tab.current).toEqual({ page: "build/vibe" });
		await tab.back();
		await click(root.querySelector(".hdocs-page .hel-column-grid .hel-card button"));
		expect(tab.current).toEqual({ page: "start/install" });
	});

	it("names the command that opens another app: the Docs app may open none, so no page links to one", async () => {
		await open({ params: { page: "build/apps" } });
		expect(root.querySelector('.hdocs-page a[href^="helenite://app/"]')).toBeNull();
		expect(root.querySelector(".hdocs-page").textContent).toContain("Apps: Open app…");
	});

	it("draws callouts and the Where it lives list on a feature page", async () => {
		await open({ params: { page: "build/publish" } });
		expect(root.textContent).toContain("Where it lives");
		expect(root.textContent).toContain("core-publish");
		await cleanup(); root.remove();
		await open({ params: { page: "ship/browser" } });
		expect(root.querySelector(".hdocs-page .hel-callout")).not.toBeNull();
	});

	it("draws in a sidebar and an embed", async () => {
		for (const placement of ["sidebar", "embed"]) {
			await open({ placement });
			expect(title()).toBe("What Helenite is");
			cleanup(); root.remove(); cleanup = null;
		}
	});
});

describe("On this page and heading links", () => {
	it("lists the page's headings, gives each heading its id, and a click is a step in the history", async () => {
		const { tab } = await open({ params: { page: "write/formatting" } });
		const page = pageOf("write/formatting");
		const items = [...root.querySelectorAll(".hdocs-otp .hel-toc-item")];
		expect(root.querySelector(".hdocs-otp .hel-toc-title").textContent).toBe("On this page");
		expect(items.map((b) => b.dataset.id)).toEqual(page.headings.map((x) => x.id));
		expect(items.map((b) => b.textContent)).toContain("Callouts");
		for (const x of page.headings) expect(root.querySelector(`.hdocs-page [id="${x.id}"]`)?.textContent.trim(), x.id).toBe(x.text);
		await click(items.find((b) => b.textContent === "Footnotes"));
		expect(tab.current).toEqual({ page: "write/formatting", at: "footnotes" });
		expect(root.querySelector(".hdocs-otp .hel-toc-item.is-active").textContent).toBe("Footnotes");
		await tab.back();
		expect(tab.current).toEqual({ page: "write/formatting" });
		expect(title()).toBe(page.title);
	});

	it("opens a page at a heading from a deep link", async () => {
		const { tab } = await open({ params: { page: "write/formatting", at: "tables" } });
		expect(tab.current).toEqual({ page: "write/formatting", at: "tables" });
		expect(root.querySelector(".hdocs-otp .hel-toc-item.is-active").textContent).toBe("Tables");
	});
});

describe("Linked from", () => {
	it("lists the pages that link to a page, folded, and a row opens its page", async () => {
		const page = site.pages.find((p) => p.linkedFrom.length > 1);
		const { tab } = await open({ params: { page: page.path } });
		const group = root.querySelector(".hdocs-backlinks .hel-list-group");
		expect(group.querySelector(".hel-list-group-title").textContent).toBe("Linked from");
		expect(group.querySelector(".hel-list-group-count").textContent).toBe(String(page.linkedFrom.length));
		expect(group.classList.contains("is-collapsed")).toBe(true);
		await click(group.querySelector(".hel-list-group-header"));
		expect(group.classList.contains("is-collapsed")).toBe(false);
		const rows = [...group.querySelectorAll(".hel-list-row")];
		expect(rows.map((r) => r.dataset.href.slice(1)).sort()).toEqual([...page.linkedFrom].sort());
		await click(rows[0]);
		expect(tab.current).toEqual({ page: rows[0].dataset.href.slice(1) });
	});
});

describe("Search", () => {
	it("shows results in place of the page, opens one at its heading, and Back returns to the results", async () => {
		const { tab } = await open({ params: { page: "write/markdown" } });
		await type("c");
		await type("callout");
		// The first character is a step; the rest replace it.
		expect(tab.history).toEqual([{ page: "write/markdown" }, { page: "write/markdown", q: "callout" }]);
		expect(root.querySelector(".hdocs-page")).toBeNull();
		expect(root.querySelector(".hdocs-count").textContent).toMatch(/^\d+ results? for “callout”$/);
		const row = rowTitled("Advanced formatting › Callouts");
		expect(row.querySelector(".hel-list-row-meta").textContent).toBe("Write");
		expect(row.querySelector(".hel-list-row-sub").textContent).toMatch(/callout/i);
		expect(row.dataset.href).toBe("/write/formatting#callouts");
		expect(root.querySelectorAll(".hdocs-results .hel-list-row").length).toBeLessThanOrEqual(30);
		await click(row);
		expect(tab.current).toEqual({ page: "write/formatting", at: "callouts" });
		expect(title()).toBe("Advanced formatting");
		expect(searchBox().value).toBe("");
		await tab.back();
		expect(tab.current).toEqual({ page: "write/markdown", q: "callout" });
		expect(searchBox().value).toBe("callout");
		expect(rowTitled("Advanced formatting › Callouts")).toBeTruthy();
	});

	it("says when nothing matches, and an empty box shows the page that was open", async () => {
		const { tab } = await open({ params: { page: "write/markdown" } });
		await type("kanbann zzz");
		expect(tab.current).toEqual({ page: "write/markdown", q: "kanbann:20zzz" });
		expect(root.querySelector(".hdocs-results .hel-empty").textContent).toBe("No pages match “kanbann zzz”. Try fewer words.");
		expect(root.querySelector(".hdocs-count")).toBeNull();
		await type("");
		expect(tab.current).toEqual({ page: "write/markdown" });
		expect(title()).toBe("Basic formatting");
	});

	it("by keyboard: Down and Up walk the rows, Enter in the box opens the first", async () => {
		const { tab } = await open();
		const key = async (el, k) => { el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); await flush(); };
		const rows = () => [...root.querySelectorAll(".hdocs-results .hel-list-row")];
		await type("dark mode");
		expect(rows()[0].classList.contains("is-active")).toBe(true);
		expect(rows()[0].querySelector(".suggestion-highlight")).not.toBeNull();
		searchBox().focus();
		await key(searchBox(), "ArrowDown");
		expect(document.activeElement).toBe(rows()[0]);
		await key(rows()[0], "ArrowDown");
		expect(document.activeElement).toBe(rows()[1]);
		expect(rows()[1].classList.contains("is-active")).toBe(true);
		await key(rows()[1], "ArrowUp");
		await key(rows()[0], "ArrowUp");
		expect(document.activeElement).toBe(searchBox());
		await key(searchBox(), "Enter");
		expect(title()).toBe("Appearance");
		await tab.back();
		expect(root.querySelector(".hdocs-count").textContent).toContain("dark mode");
	});

	it("Enter before the results are drawn still opens the first, and Back returns to them", async () => {
		const { tab } = await open();
		searchBox().value = "shortcut";
		searchBox().dispatchEvent(new Event("input", { bubbles: true }));
		searchBox().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
		await new Promise((r) => setTimeout(r, 300));
		await flush();
		expect(title()).toBe("Hotkeys");
		await tab.back();
		expect(root.querySelector(".hdocs-count").textContent).toContain("shortcut");
	});

	it("opens on a search from a deep link", async () => {
		await open({ params: { q: "fold:20callout" } });
		expect(searchBox().value).toBe("fold callout");
		expect(root.querySelector(".hdocs-results")).toBeTruthy();
	});
});

// The renderer at a width of its own: happy-dom has no layout, so the format is handed in.
describe("the reader by width", () => {
	let host = null;
	afterEach(() => { if (host) { render(null, host); host.remove(); host = null; } });
	async function draw(format, start = {}) {
		host = document.createElement("div");
		document.body.appendChild(host);
		const steps = [];
		function Harness() {
			const [route, setRoute] = useState(start);
			const go = (next, o = {}) => { const to = Object.fromEntries(Object.entries(next).filter(([, v]) => v)); steps.push([to, !!o.replace]); setRoute(to); };
			return h(Docs, { api: { workspace: {} }, site, route, go, format });
		}
		render(h(Harness, {}), host);
		await flush();
		return steps;
	}
	const titles = () => [...host.querySelectorAll(".hel-toc-title")].map((t) => t.textContent);

	it("puts On this page in a column from 1040px, as ticks from 480px and in a folded panel above the page below it", async () => {
		await draw("full", { page: "write/formatting" });
		expect(host.querySelector(".hdocs-layout > .hdocs-otp.is-panel .hel-toc").classList.contains("is-collapsed")).toBe(false);
		expect(titles()).toEqual(["Write", "On this page"]);
		render(null, host); host.remove();
		await draw("wide", { page: "write/formatting" });
		expect(host.querySelector(".hdocs-layout > .hdocs-otp.is-ticks .hel-toc.is-ticks")).toBeTruthy();
		render(null, host); host.remove();
		await draw("narrow", { page: "write/formatting" });
		// The contents are behind the bar's Contents button.
		expect(host.querySelector(".hdocs-nav")).toBeNull();
		expect(titles()).toEqual(["On this page"]);
		expect(host.querySelector(".hdocs-otp.is-fold .hel-toc").classList.contains("is-collapsed")).toBe(true);
	});

	it("draws no outline for a page with fewer than two headings", async () => {
		const short = { ...site, pages: site.pages.map((p) => (p.path === "write/formatting" ? { ...p, headings: p.headings.slice(0, 1), linkedFrom: [] } : p)) };
		host = document.createElement("div");
		document.body.appendChild(host);
		render(h(Docs, { api: { workspace: {} }, site: short, route: { page: "write/formatting" }, go: () => {}, format: "full" }), host);
		await flush();
		expect(host.querySelector(".hdocs-otp")).toBeNull();
		// And no "Linked from" when nothing links to the page.
		expect(host.querySelector(".hdocs-backlinks")).toBeNull();
		expect(host.querySelector(".hdocs-pager")).toBeTruthy();
	});

	it("under 480px keeps the search box in the bar, beside the Contents button", async () => {
		const steps = await draw("narrow", { page: "write/markdown" });
		const bar = host.querySelector(".hdocs-bar");
		expect(bar.querySelector(".hel-tab")).toBeNull();
		expect(bar.querySelector('[aria-label="Contents"]')).toBeTruthy();
		const box = bar.querySelector(".hel-search");
		box.value = "callout";
		box.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((r) => setTimeout(r, 160));
		await flush();
		expect(steps.at(-1)).toEqual([{ page: "write/markdown", q: "callout" }, false]);
		expect(host.querySelectorAll(".hdocs-results .hel-list-row").length).toBeGreaterThan(0);
		box.value = "";
		box.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((r) => setTimeout(r, 160));
		await flush();
		expect(steps.at(-1)).toEqual([{ page: "write/markdown" }, true]);
		expect(host.querySelector(".hdocs-page .hel-card-title").textContent).toBe("Basic formatting");
	});
});
