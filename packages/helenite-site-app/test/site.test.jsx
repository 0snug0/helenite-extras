// Helenite Site mounted in jsdom with a fake api: the bar (logo, name, tabs and links, Compare layout, Get Helenite),
// each page's sections and product demos, the route ({ page, look }) reported to the tab so Back and Forward walk the
// pages and the two looks, the Pages menu in a narrow pane, the Changelog with and without entries, and the Download
// page's state before a public build.
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as data from "site:pages";
import * as changelog from "site:changelog";
import { render } from "preact";
import mount from "../src/main.jsx";
import { extra } from "../src/extra/sections.jsx";
import { AREAS as SHOWN } from "../src/extra/areas.js";
import { AREAS, asUpdates, entriesIn, linesOf, shortOf } from "../vite.changelog.mjs";
import { ChangelogContext } from "../src/extra/Changelog.jsx";
import Fixture from "./fixtures/changelog.mdx";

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
	it("lists Home, Demo, Features, Changelog and Download, with the Library and Docs links between the tabs", () => {
		expect(data.pages.map((p) => [p.page, p.title])).toEqual([["index", "Home"], ["demo", "Demo"], ["features", "Features"], ["changelog", "Changelog"], ["download", "Download"]]);
		expect(data.site.tabs).toEqual([
			{ title: "Home", page: "index" },
			{ title: "Demo", page: "demo" },
			{ title: "Features", page: "features" },
			{ title: "Library", href: "helenite://app/community-hub", web: "/library/" },
			{ title: "Changelog", page: "changelog" },
			{ title: "Docs", href: "helenite://app/helenite-docs", web: "/docs/" },
		]);
		expect(data.site).toMatchObject({ name: "helenite", action: { text: "Get Helenite", href: "/download" } });
		expect(data.site.logo).toMatch(/^data:image\/svg\+xml;base64,/);
		expect(data.site.logoDark).toMatch(/^data:image\/svg\+xml;base64,/);
		for (const p of data.pages) expect(p.description).toBeTruthy();
	});

	it("draws the bar: the mark and the name, the tabs, Compare layout, then Get Helenite at the far right", async () => {
		await open();
		const bar = root.querySelector(".hsite-bar");
		expect([...bar.querySelectorAll(".hsite-name img.hsite-logo")].map((i) => i.className)).toEqual(["hsite-logo is-light", "hsite-logo is-dark"]);
		expect(bar.querySelector(".hsite-name").textContent).toBe("helenite");
		expect(tabs().map((t) => t.textContent)).toEqual(["Home", "Demo", "Features", "Library", "Changelog", "Docs"]);
		expect(tabs().map((t) => t.dataset.href)).toEqual(["/", "/demo/", "/features/", "/library/", "/changelog/", "/docs/"]);
		const compare = bar.querySelector('button[aria-label="Compare layout"]');
		expect(compare.title).toBe("Compare layout");
		expect(compare.querySelector('[data-icon="columns-2"]')).not.toBeNull();
		expect(compare.nextElementSibling).toBe(bar.lastElementChild);
		const cta = bar.lastElementChild;
		expect(cta.textContent).toBe("Get Helenite");
		expect(cta.classList.contains("mod-cta")).toBe(true);
		expect(cta.dataset.href).toBe("/download/");
	});

	it("opens on Home: the hero, the intro video, four showcases, the use cases and the call to action", async () => {
		await open();
		expect(h1()).toBe("Work with your harness, not around it");
		const opening = root.querySelector(".hsite-opening");
		expect([...opening.querySelectorAll("section.hel-hero button")].map((b) => [b.textContent, b.classList.contains("mod-cta"), b.dataset.href])).toEqual([["Get Helenite", true, "/download/"], ["Try the demo", false, "/demo/"]]);
		expect(opening.querySelector(".hsite-video > img").getAttribute("src")).toBeTruthy();
		expect(opening.querySelector("video, .product-demo")).toBeNull();
		const shows = [...root.querySelectorAll(".hsite-page > .hsite-showcase")];
		expect(shows.map((s) => [s.id, s.querySelector("h2").textContent])).toEqual([["plan", "Plan the work"], ["build", "Build with agents"], ["run", "Run what you build"], ["write", "Keep your notes"]]);
		for (const s of shows) {
			expect(s.querySelector(".hsite-demo .product-demo"), s.id).not.toBeNull();
			expect(s.querySelector("button.hsite-more").textContent).toBe("Read more");
			expect(s.querySelector("button.hsite-more").dataset.href).toBe(`/features/#${s.id}`);
		}
		expect(root.querySelector(".hsite-page > h2").textContent).toBe("What you can do with it");
		expect([...root.querySelectorAll(".hel-column-grid .hel-card-title")].map((t) => t.textContent)).toEqual(["Run a project", "Ship production code", "Apps for yourself", "Apps for other people", "Develop for Helenite", "Automate chores", "A work desk", "Write and think"]);
		expect(root.querySelector(".hel-card.is-attention .hel-card-title").textContent).toBe("Turn your next idea into a ticket");
		expect(root.querySelector(".hsite-foot").textContent).toBe("helenite. This page is itself a Helenite app.");
	});

	describe("the intro video", () => {
		const VIDEO = "https://0snug0.github.io/helenite-extras/intro/helenite-intro.mp4";
		const playButton = () => root.querySelector(".hsite-video button");
		const asWebPage = () => { const s = document.createElement("script"); s.id = "helenite-web"; s.type = "application/json"; document.body.appendChild(s); return () => s.remove(); };

		it("waits behind an icon-only play button, and opens in a browser tab from Helenite", async () => {
			const { api } = await open();
			expect(playButton().getAttribute("aria-label")).toBe("Play the intro (54 seconds)");
			expect(playButton().textContent).toBe("");
			expect(playButton().dataset.href).toBe(VIDEO);
			await click(playButton());
			expect(api.workspace.openUrl).toHaveBeenCalledWith(VIDEO);
			expect(root.querySelector("video")).toBeNull();
		});

		it("plays in place on the web, and falls back to the poster and a link when it cannot load", async () => {
			const leave = asWebPage();
			try {
				const { api } = await open();
				await click(playButton());
				const video = root.querySelector(".hsite-video > video");
				expect(video.getAttribute("src")).toBe(VIDEO);
				expect(api.workspace.openUrl).not.toHaveBeenCalled();
				video.dispatchEvent(new Event("error"));
				await flush();
				expect(root.querySelector("video")).toBeNull();
				expect(root.querySelector(".hsite-video > img")).not.toBeNull();
				await click(buttonNamed("Open the video"));
				expect(api.workspace.openUrl).toHaveBeenCalledWith(VIDEO);
			} finally {
				leave();
			}
		});
	});

	it("every demo has a play/pause icon button with a tooltip", async () => {
		await open();
		const demos = [...root.querySelectorAll(".product-demo")];
		expect(demos.length).toBe(4);
		for (const d of demos) {
			const b = d.querySelector("button.clickable-icon");
			expect(b.getAttribute("aria-label")).toMatch(/^(Pause|Play) demo$/);
		}
	});

	it("Features: a hero, then each group as a showcase with an anchor and its cards", async () => {
		await open({ params: { page: "features" } });
		expect(h1()).toBe("What Helenite does");
		const page = root.querySelector(".hsite-page");
		expect([...page.querySelectorAll(":scope > .hsite-showcase")].map((s) => [s.id, s.querySelector("h2").textContent])).toEqual([
			["plan", "Plan the work"], ["build", "Build with agents"], ["run", "Run and share"], ["write", "Write"],
		]);
		expect(page.querySelectorAll(".hsite-showcase .product-demo").length).toBe(4);
		expect(page.querySelectorAll(".hel-column-grid").length).toBe(4);
		expect(page.querySelectorAll(".hel-column-grid .hel-card").length).toBe(11);
		expect(tabs().find((t) => t.classList.contains("is-active")).textContent).toBe("Features");
	});

	it("Library and Docs open their apps and never stay the chosen tab", async () => {
		const { api, tab } = await open();
		await click(tabs()[3]);
		expect(api.workspace.openApp).toHaveBeenLastCalledWith("community-hub");
		await click(tabs()[5]);
		expect(api.workspace.openApp).toHaveBeenLastCalledWith("helenite-docs");
		expect(tabs().find((t) => t.classList.contains("is-active")).textContent).toBe("Home");
		expect(tab.history).toEqual([{}]);
		// The opening's second button is a page of the site.
		await click(buttonNamed("Try the demo"));
		expect(tab.current).toEqual({ page: "demo" });
	});

	it("Compare layout switches to look B and back, as steps Back and Forward walk, and pages keep the look", async () => {
		const { tab } = await open();
		const compare = () => root.querySelector('.hsite-bar button[aria-label="Compare layout"]');
		expect(root.querySelector(".hsite").className).toBe("hsite");
		expect(compare().getAttribute("aria-pressed")).toBe("false");
		await click(compare());
		expect(tab.current).toEqual({ look: "b" });
		expect(root.querySelector(".hsite").className).toBe("hsite is-look-b");
		expect(compare().getAttribute("aria-pressed")).toBe("true");
		expect(h1()).toBe("Work with your harness, not around it");
		await click(tabs()[2]);
		expect(tab.current).toEqual({ look: "b", page: "features" });
		expect(root.querySelector(".hsite").className).toBe("hsite is-look-b");
		await click(compare());
		expect(tab.current).toEqual({ page: "features" });
		expect(root.querySelector(".hsite").className).toBe("hsite");
		await tab.back();
		expect(root.querySelector(".hsite").className).toBe("hsite is-look-b");
		await tab.back();
		expect(h1()).toBe("Work with your harness, not around it");
		await tab.back();
		expect(root.querySelector(".hsite").className).toBe("hsite");
	});

	it("keeps look B when a button in the page opens another page", async () => {
		const { tab } = await open();
		await click(root.querySelector('.hsite-bar button[aria-label="Compare layout"]'));
		await click(buttonNamed("Get Helenite", root.querySelector(".hel-card.is-attention")));
		expect(tab.current).toEqual({ page: "download", look: "b" });
		await click(buttonNamed("See what it does"));
		expect(tab.current).toEqual({ page: "features", look: "b" });
		await click(root.querySelector(".hsite-bar > .mod-cta"));
		expect(tab.current).toEqual({ page: "download", look: "b" });
	});

	it("opens look B from a deep link, and ignores a look it does not have", async () => {
		await open({ params: { look: "b" } });
		expect(root.querySelector(".hsite").className).toBe("hsite is-look-b");
		cleanup(); root.remove();
		await open({ params: { look: "z" } });
		expect(root.querySelector(".hsite").className).toBe("hsite");
	});

	it("Changelog says there is nothing yet while the docs have no changelog", async () => {
		await open({ params: { page: "changelog" } });
		expect(h1()).toBe("Changelog");
		expect(root.querySelector(".hel-hero-lead").textContent).toBe("What changed, newest first.");
		if (!changelog.entries) expect(root.querySelector(".hsite-page .hel-empty").textContent).toBe("Nothing to report yet.");
		else expect(root.querySelectorAll(".hsite-changelog .hel-card").length).toBe(changelog.entries);
	});

	it("reads a changelog written as ## sections as one entry per section", () => {
		const source = '---\ntitle: "Changelog"\n---\n\nIntro.\n\n## 13 December 2026\n\n- One, see [Create](/build/create) and [the web](https://example.com).\n\n```md\n## not an entry\n```\n\n## 1 December 2026\n\nOpened.\n';
		expect(entriesIn(source)).toBe(2);
		const out = asUpdates(source);
		expect(out.startsWith('---\ntitle: "Changelog"\n---\n')).toBe(true);
		expect(out).not.toContain("Intro.");
		expect(out).toContain('<Update label="13 December 2026" areas="">\n\n- One, see [Create](/build/create) and [the web](https://example.com).\n\n```md\n## not an entry\n```\n\n</Update>');
		expect(out).toContain('<Update label="1 December 2026" areas="">\n\nOpened.\n\n</Update>');
		expect(entriesIn(out)).toBe(2);
		const updates = '<Update label="x">\n\n## inside\n\n</Update>\n';
		expect(asUpdates(updates)).toBe(updates);
		expect(entriesIn(updates)).toBe(1);
	});

	it("keeps each line's area and docs links, and shortens a line for Home", () => {
		expect(AREAS).toEqual(SHOWN);
		const source = "## 2 January 2027\n\n- **Plan.** Comment on a line, then send it. See [Git](/ship/git#comment-on-a-line).\n- No area here.\n\n```md\n- **Write.** not a line\n```\n";
		const [day] = linesOf(source);
		expect(day.lines.map((l) => [l.area, l.links.map((x) => x.href)])).toEqual([["plan", ["/ship/git#comment-on-a-line"]], ["", []]]);
		expect(asUpdates(source)).toContain('areas="plan">');
		expect(shortOf(day.lines[0].text)).toBe("Comment on a line");
		expect(shortOf("Press `Cmd+F` in [a note](/write/editor).")).toBe("Press Cmd+F in a note");
	});

	it("narrows the changelog to an area as a step of its own, hiding other days and the bold word", async () => {
		const { api, tab } = await open({ params: { page: "changelog" } });
		const areas = () => [...root.querySelectorAll(".hsite-areas button")];
		const titles = () => [...root.querySelectorAll(".hsite-changelog .hel-card-title")].map((t) => t.textContent);
		const days = linesOf(readFileSync(join(import.meta.dirname, "../../../docs/site/start/changelog.mdx"), "utf8"));
		expect(areas().map((b) => b.textContent)).toEqual(["All", "Plan", "Agents", "Build", "Write"]);
		expect(titles()).toEqual(days.map((d) => d.label));
		expect(root.querySelector(".hsite-changelog li strong")?.textContent).not.toBe("Plan.");
		await click(areas()[2]);
		expect(tab.current).toEqual({ page: "changelog", area: "agents" });
		const agents = days.filter((d) => d.lines.some((l) => l.area === "agents"));
		expect(titles()).toEqual(agents.map((d) => d.label));
		expect(root.querySelectorAll(".hsite-changelog li").length).toBe(agents.flatMap((d) => d.lines).filter((l) => l.area === "agents").length);
		expect(areas()[2].getAttribute("aria-pressed")).toBe("true");
		await tab.back();
		expect(titles()).toEqual(days.map((d) => d.label));
		expect(areas()[0].getAttribute("aria-pressed")).toBe("true");
		await tab.forward();
		expect(titles().length).toBe(agents.length);
		await click(root.querySelector(".hsite-changelog li a"));
		expect(api.workspace.openApp).toHaveBeenLastCalledWith("helenite-docs", { params: expect.objectContaining({ page: expect.any(String) }) });
		// The area is left behind on another page.
		await click(tabs()[2]);
		expect(tab.current).toEqual({ page: "features" });
	});

	it("says there is nothing in an area that has no line", async () => {
		root = document.createElement("div");
		document.body.appendChild(root);
		render(<ChangelogContext.Provider value={{ area: "write", setArea: () => {}, openDocs: () => {} }}><extra.Changelog Content={Fixture} entries={2} areas={[]} /></ChangelogContext.Provider>, root);
		cleanup = () => render(null, root);
		await flush();
		expect(root.querySelector(".hel-empty").textContent).toBe("Nothing here yet.");
		expect(root.querySelector(".hel-card")).toBeNull();
	});

	it("names the newest change on Home, above the video, and opens the changelog", async () => {
		const { tab } = await open();
		const button = root.querySelector(".hsite-new button");
		expect(button.textContent).toBe(`New: ${changelog.newest}`);
		expect(button.title).toBe("Open the changelog");
		expect(button.compareDocumentPosition(root.querySelector(".hsite-video")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await click(button);
		expect(tab.current).toEqual({ page: "changelog" });
	});

	it("Changelog draws one card per entry of the docs' changelog", async () => {
		const source = readFileSync(join(import.meta.dirname, "fixtures/changelog.mdx"), "utf8");
		expect(entriesIn(source)).toBe(2);
		expect(entriesIn("# Changelog\n\n```mdx\n<Update label=\"x\">\n```\n")).toBe(0);
		root = document.createElement("div");
		document.body.appendChild(root);
		render(<extra.Changelog Content={Fixture} entries={2} />, root);
		cleanup = () => render(null, root);
		await flush();
		const cards = [...root.querySelectorAll(".hsite-changelog .hel-card")];
		expect(cards.map((c) => c.querySelector(".hel-card-title").textContent)).toEqual(["13 December 2026", "1 December 2026"]);
		expect(cards[0].querySelector(".hsite-text").textContent).toBe("Docs and site");
		expect(cards[0].querySelectorAll("li").length).toBe(2);
		expect(cards[1].textContent).toContain("The community library opened.");
		expect(root.querySelector(".hel-empty")).toBeNull();
	});

	it("says Download is not public yet, with only a default button to the features, then what it needs", async () => {
		const { tab } = await open({ params: { page: "download" } });
		expect(h1()).toBe("Get Helenite");
		expect(root.querySelector(".hel-hero-lead").textContent).toBe("For Mac. Not public yet: the first public build is on its way.");
		expect(tabs().some((t) => t.classList.contains("is-active"))).toBe(false);
		expect([...root.querySelectorAll(".hel-column-grid .hel-card-title")].map((t) => t.textContent)).toEqual(["Requirements", "After install"]);
		const buttons = [...root.querySelectorAll("section.hel-hero button")];
		expect(buttons.map((b) => b.textContent)).toEqual(["See what it does"]);
		expect(buttons[0].classList.contains("mod-cta")).toBe(false);
		await click(buttons[0]);
		expect(tab.current).toEqual({ page: "features" });
	});

	it("reports every page, so Back and Forward walk Home, Features and Changelog", async () => {
		const { tab } = await open();
		await click(tabs()[2]);
		await click(tabs()[4]);
		expect(tab.history.slice(-2)).toEqual([{ page: "features" }, { page: "changelog" }]);
		await tab.back();
		expect(h1()).toBe("What Helenite does");
		await tab.back();
		expect(h1()).toBe("Work with your harness, not around it");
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

	it("folds the tabs and Get Helenite into the Pages menu in a narrow pane, beside Compare layout", async () => {
		const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => 320);
		try {
			const { api } = await open();
			const bar = root.querySelector(".hsite-bar");
			expect(bar.querySelector(".hel-tabs")).toBeNull();
			expect(bar.querySelector(".hsite-name img.hsite-logo")).not.toBeNull();
			expect([...bar.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))).toEqual(["Compare layout", "Pages"]);
			const menu = bar.querySelector('button[aria-label="Pages"]');
			expect(menu.title).toBe("Pages");
			await click(menu);
			expect(api.ui.menu).toHaveBeenCalled();
			const spec = api.ui.menu.mock.calls[0][0];
			expect(spec.items.map((i) => i.label ?? "-")).toEqual(["Home", "Demo", "Features", "Library", "Changelog", "Docs", "-", "Get Helenite"]);
		} finally {
			width.mockRestore();
		}
	});
});
