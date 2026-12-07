// Helenite Site mounted in jsdom with a fake api: the bar (logo, name, tabs, Get Helenite), each page's sections, the
// route ({ page }) reported to the tab so Back and Forward walk the pages, the Pages menu in a narrow pane, and the
// Download page's state before a public build.
import { afterEach, describe, expect, it, vi } from "vitest";
import * as data from "site:pages";
import mount from "../src/main.jsx";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function fakeApi({ params = {} } = {}) {
	const history = [];
	let at = -1;
	let navigate = null;
	const api = {
		view: {
			params, placement: "tab",
			page(p, { replace } = {}) {
				if (at >= 0 && JSON.stringify(history[at]) === JSON.stringify(p)) return;
				if (replace && at >= 0) history[at] = { ...p };
				else { history.splice(at + 1); history.push({ ...p }); at = history.length - 1; }
			},
			onNavigate(cb) { navigate = cb; return () => { navigate = null; }; },
		},
		workspace: { openApp: vi.fn(), openUrl: vi.fn(), openNote: vi.fn() },
		ui: { notice: vi.fn(), icons: vi.fn(async () => ({})), menu: vi.fn(async () => null), modal: vi.fn() },
	};
	const tab = {
		history,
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
const h1 = () => root.querySelector("section.hel-hero h1")?.textContent;
const tabs = () => [...root.querySelectorAll(".hsite-bar .hel-tab")];
const buttonNamed = (text, within = root) => [...within.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const click = async (el) => { el.click(); await flush(); };

describe("Helenite Site", () => {
	it("lists Home, Features and Download, with the logo and Get Helenite in site.json", () => {
		expect(data.pages.map((p) => [p.page, p.title])).toEqual([["index", "Home"], ["features", "Features"], ["download", "Download"]]);
		expect(data.site).toMatchObject({ name: "helenite", action: { text: "Get Helenite", href: "/download" } });
		expect(data.site.logo).toMatch(/^data:image\/svg\+xml;base64,/);
		expect(data.site.logoDark).toMatch(/^data:image\/svg\+xml;base64,/);
		for (const p of data.pages) expect(p.description).toBeTruthy();
	});

	it("draws the bar: the mark and the name, the page tabs, then Get Helenite at the far right", async () => {
		await open();
		const bar = root.querySelector(".hsite-bar");
		expect([...bar.querySelectorAll(".hsite-name img.hsite-logo")].map((i) => i.className)).toEqual(["hsite-logo is-light", "hsite-logo is-dark"]);
		expect(bar.querySelector(".hsite-name").textContent).toBe("helenite");
		expect(tabs().map((t) => t.textContent)).toEqual(["Home", "Features", "Download"]);
		expect(tabs().map((t) => t.dataset.href)).toEqual(["/", "/features/", "/download/"]);
		const cta = bar.lastElementChild;
		expect(cta.textContent).toBe("Get Helenite");
		expect(cta.classList.contains("mod-cta")).toBe(true);
		expect(cta.dataset.href).toBe("/download/");
	});

	it("opens on Home: the hero, the four groups, three questions and the call to action", async () => {
		await open();
		expect(h1()).toBe("Your notes, your agents and your apps, in one workspace");
		expect(root.querySelector(".hel-hero-lead").textContent).toMatch(/like Obsidian.*like VS Code/);
		const hero = root.querySelector("section.hel-hero");
		expect([...hero.querySelectorAll("button")].map((b) => [b.textContent, b.classList.contains("mod-cta")])).toEqual([["Get Helenite", true], ["See features", false]]);
		expect([...root.querySelectorAll(".hel-column-grid .hel-card-title")].map((t) => t.textContent)).toEqual(["Write", "Agents", "Plan and ship", "Build apps"]);
		expect([...root.querySelectorAll(".hsite-faq .hel-disclosure")].map((d) => d.querySelector(".hel-card-title").textContent)).toEqual([
			"Does it work with my Obsidian vault?", "Where does my data live?", "Which AI does it use?",
		]);
		expect(root.querySelector(".hel-card.is-attention .hel-card-title").textContent).toBe("Build your first app this afternoon");
		expect(root.querySelector(".hsite-foot").textContent).toBe("helenite. This page is itself a Helenite app.");
	});

	it("shows each group of Features under a heading with an anchor", async () => {
		await open({ params: { page: "features" } });
		const page = root.querySelector(".hsite-page");
		expect([...page.querySelectorAll(":scope > h2")].map((h) => [h.id, h.textContent])).toEqual([
			["write", "Write"], ["agents", "Agents"], ["plan-and-ship", "Plan and ship"], ["build-apps", "Build apps"],
		]);
		for (const grid of page.querySelectorAll(":scope > h2 + .hel-column-grid, :scope > h2 + * .hel-column-grid")) expect(grid.querySelectorAll(".hel-card").length).toBe(4);
		expect(page.querySelectorAll(".hel-column-grid .hel-card").length).toBe(16);
		expect(tabs().find((t) => t.classList.contains("is-active")).textContent).toBe("Features");
	});

	it("says Download is not public yet, with only a default button to the features", async () => {
		const { tab } = await open({ params: { page: "download" } });
		expect(h1()).toBe("Get Helenite");
		expect(root.querySelector(".hel-hero-lead").textContent).toBe("For Mac. Not public yet: the first public build is on its way.");
		const buttons = [...root.querySelectorAll("section.hel-hero button")];
		expect(buttons.map((b) => b.textContent)).toEqual(["See what it does"]);
		expect(buttons[0].classList.contains("mod-cta")).toBe(false);
		await click(buttons[0]);
		expect(tab.current).toEqual({ page: "features" });
	});

	it("reports every page, so Back and Forward walk Home, Features and Download", async () => {
		const { tab } = await open();
		await click(tabs()[1]);
		await click(tabs()[2]);
		expect(tab.history.slice(-2)).toEqual([{ page: "features" }, { page: "download" }]);
		await tab.back();
		expect(root.querySelector(".hsite-page > h2")?.id).toBe("write");
		await tab.back();
		expect(h1()).toBe("Your notes, your agents and your apps, in one workspace");
		await tab.forward();
		expect(tabs().find((t) => t.classList.contains("is-active")).textContent).toBe("Features");
	});

	it("Get Helenite in the bar and the hero opens Download", async () => {
		const { tab } = await open();
		await click(root.querySelector(".hsite-bar > .mod-cta"));
		expect(tab.current).toEqual({ page: "download" });
		await tab.back();
		await click(buttonNamed("Get Helenite", root.querySelector("section.hel-hero")));
		expect(tab.current).toEqual({ page: "download" });
	});

	it("folds the tabs and Get Helenite into the Pages menu in a narrow pane", async () => {
		const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => 320);
		try {
			const { api } = await open();
			const bar = root.querySelector(".hsite-bar");
			expect(bar.querySelector(".hel-tabs")).toBeNull();
			expect(bar.querySelector(".hsite-name img.hsite-logo")).not.toBeNull();
			const menu = bar.querySelector('button[aria-label="Pages"]');
			expect(menu.title).toBe("Pages");
			await click(menu);
			expect(api.ui.menu).toHaveBeenCalled();
			const spec = api.ui.menu.mock.calls[0][0];
			expect(spec.items.map((i) => i.label ?? "-")).toEqual(["Home", "Features", "Download", "-", "Get Helenite"]);
		} finally {
			width.mockRestore();
		}
	});
});
