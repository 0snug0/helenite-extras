// Helenite Docs mounted in happy-dom with a fake api: the pages are docs/site's, in docs.json order; each page is a
// screen reported to the tab, so Back and Forward walk them; old embeds still open the same page; links route.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import * as site from "docs:site";
import mount from "../src/main.jsx";
import { navigationOf, pagesOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const docsJson = JSON.parse(readFileSync(join(import.meta.dirname, "../../../docs/site/docs.json"), "utf8"));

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
const activeTab = () => root.querySelector(".hel-toolbar .hel-tab.is-active")?.dataset.tab;
const buttonNamed = (text) => [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const click = async (el) => { el.click(); await flush(); };

describe("Helenite Docs", () => {
	it("lists the pages of docs.json, in its order, each with a title", () => {
		expect(site.pages.map((p) => p.path)).toEqual(pagesOf(navigationOf(docsJson)));
		expect(site.navigation.tabs.map((t) => t.id)).toEqual(["start", "write", "agents", "ship", "build", "reference"]);
		for (const p of site.pages) expect(p.title).toBeTruthy();
	});

	it("opens on the first page, the quickstart, and a tab's overview has a card per feature", async () => {
		await open();
		expect(title()).toBe("Quickstart");
		expect(activeTab()).toBe("start");
		expect(root.textContent).toMatch(/The five steps/);
		expect(root.querySelector(".hel-toc-item.is-active").textContent).toBe("Quickstart");
		cleanup(); root.remove(); cleanup = null;
		await open({ params: { page: "ship/index" } });
		expect(title()).toBe("Overview");
		expect(root.querySelectorAll(".hdocs-page .hel-column-grid .hel-card").length).toBe(11);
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
		await click([...root.querySelectorAll(".hel-toc-item")].find((b) => b.textContent === "Reusable agents"));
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

	it("says when a page is not in the docs, with a way to the first page", async () => {
		const { tab } = await open({ params: { page: "nope/gone" } });
		expect(root.querySelector(".hel-empty").textContent).toContain("This page is not in the docs.");
		await click(buttonNamed("Go to the first page"));
		expect(tab.current).toEqual({ page: "start/quickstart" });
		expect(title()).toBe("Quickstart");
	});

	it("follows links: a link to a page routes, and so does a card's Read more", async () => {
		const { tab } = await open();
		await click([...root.querySelectorAll(".hdocs-page a")].find((a) => a.textContent === "Install"));
		expect(tab.current).toEqual({ page: "start/install" });
		cleanup(); root.remove(); cleanup = null;
		const ship = await open({ params: { page: "ship/index" } });
		await click(root.querySelector(".hdocs-page .hel-column-grid .hel-card button"));
		expect(ship.tab.current).toEqual({ page: "ship/queue" });
	});

	it("opens another app from a helenite://app link", async () => {
		const { tab } = await open({ params: { page: "build/vibe" } });
		await click([...root.querySelectorAll(".hdocs-page a")].find((a) => a.textContent === "Open Plugin Studio"));
		expect(tab.opened).toEqual(["plugin-studio"]);
	});

	it("draws callouts on a feature page, and a screenshot in its frame with its caption", async () => {
		await open({ params: { page: "build/publish" } });
		expect(root.querySelector(".hdocs-page .hel-callout").textContent).toMatch(/not switched on/);
		cleanup(); root.remove(); cleanup = null;
		await open({ params: { page: "ship/queue" } });
		const img = root.querySelector(".hdocs-page img");
		expect(img.getAttribute("src")).toMatch(/^data:image\/webp/);
		expect(img.getAttribute("alt")).toMatch(/Work Queue board/);
		expect(root.textContent).toContain("The board of a sample vault");
	});

	it("walks heading jumps with Back and Forward, each a step of its own", async () => {
		const { tab } = await open({ params: { page: "agents/reusable" } });
		const page = site.pages.find((p) => p.path === "agents/reusable");
		expect(page.headings.length).toBeGreaterThan(1);
		expect([...root.querySelectorAll(".hdocs-otp .hel-toc-item")].map((b) => b.textContent)).toEqual(page.headings.map((h) => h.text));
		for (const h of page.headings) expect(root.querySelector(`.hdocs-page [id="${h.id}"]`).textContent).toBe(h.text);
		await click(root.querySelectorAll(".hdocs-otp .hel-toc-item")[1]);
		expect(tab.current).toEqual({ page: "agents/reusable", section: page.headings[1].id });
		await click(root.querySelector(".hdocs-next"));
		expect(tab.current.section).toBeUndefined();
		await tab.back();
		expect(title()).toBe("Reusable agents");
		expect(root.querySelector(".hdocs-otp .hel-toc-item.is-active").textContent).toBe(page.headings[1].text);
		await tab.back();
		expect(tab.current).toEqual({ page: "agents/reusable" });
		expect(root.querySelector(".hdocs-otp .hel-toc-item.is-active").textContent).toBe(page.headings[0].text);
	});

	it("switches to layout B with the Compare layout button, keeps it from page to page, and Back returns to A", async () => {
		const { tab } = await open({ params: { page: "agents/reusable" } });
		expect(root.querySelector(".hdocs-app").classList.contains("is-layout-b")).toBe(false);
		expect(root.querySelector('.hdocs-bar [aria-label="Compare layout"]').getAttribute("aria-pressed")).toBe("false");
		await click(root.querySelector('[aria-label="Compare layout"]'));
		expect(tab.current).toEqual({ page: "agents/reusable", layout: "b" });
		expect(root.querySelector(".hdocs-bar")).toBeNull();
		expect(root.querySelectorAll(".hel-tab").length).toBe(0);
		expect(root.querySelector('.hdocs-nav [aria-label="Compare layout"]').getAttribute("aria-pressed")).toBe("true");
		expect([...root.querySelectorAll(".hdocs-nav .hel-toc-item.is-group")].map((b) => b.textContent).filter((t) => site.navigation.tabs.some((x) => x.title === t))).toEqual(site.navigation.tabs.map((t) => t.title));
		await click(root.querySelector(".hdocs-next"));
		expect(tab.current).toEqual({ page: "agents/subagents", layout: "b" });
		await click(root.querySelector('[aria-label="Compare layout"]'));
		expect(tab.current).toEqual({ page: "agents/subagents" });
		expect(root.querySelector(".hdocs-bar")).not.toBeNull();
		await tab.back();
		expect(root.querySelector(".hdocs-app").classList.contains("is-layout-b")).toBe(true);
		await tab.back();
		await tab.back();
		expect(tab.current).toEqual({ page: "agents/reusable" });
		expect(root.querySelector(".hdocs-app").classList.contains("is-layout-b")).toBe(false);
	});

	it("opens straight in layout B from a link, and finds a page by its words", async () => {
		const { tab } = await open({ params: { layout: "b" } });
		expect(root.querySelector(".hdocs-app").classList.contains("is-layout-b")).toBe(true);
		expect(title()).toBe("Quickstart");
		expect(site.index.length).toBe(site.pages.length);
		const box = root.querySelector(".hdocs-find");
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
		const input = box.querySelector("input");
		input.value = "work queue";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		expect(box.querySelector(".hel-list-row-title").textContent).toBe("Work Queue");
		await click(box.querySelector(".hel-list-row"));
		expect(tab.current).toEqual({ page: "ship/queue", layout: "b" });
	});

	it("draws in a sidebar and an embed", async () => {
		for (const placement of ["sidebar", "embed"]) {
			await open({ placement });
			expect(title()).toBe("Quickstart");
			cleanup(); root.remove(); cleanup = null;
		}
	});
});
