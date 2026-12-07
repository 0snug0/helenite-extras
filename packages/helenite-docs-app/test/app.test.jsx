// The docs app mounted in happy-dom with a fake api: every group and feature draws, each screen is reported to the tab
// so Back and Forward walk them, and the content names what it should.
import { afterEach, describe, expect, it } from "vitest";
import mount from "../src/main.jsx";
import { GROUPS } from "../src/content/index.js";

const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function fakeApi({ params = {}, placement = "tab" } = {}) {
	const history = [];
	let at = -1;
	let navigate = null;
	const opened = [];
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
		workspace: { openApp: (id) => { opened.push(id); }, openUrl: () => {}, openNote: () => {} },
		ui: { notice: () => {} },
	};
	const tab = {
		history, opened,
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
const clickTab = async (id) => { root.querySelector(`[data-tab="${id}"]`).click(); await flush(); };
const readMore = async (id) => { root.querySelector(`[data-feature="${id}"] button`).click(); await flush(); };
const cards = () => [...root.querySelectorAll("[data-feature]")].map((c) => c.dataset.feature);

describe("Helenite Docs", () => {
	it("opens on the first group with a card per feature", async () => {
		await open();
		expect(cards()).toEqual(GROUPS[0].features.map((f) => f.id));
		expect(root.querySelector(".hel-tab.is-active").dataset.tab).toBe("write");
	});

	it("draws every group and every feature", async () => {
		await open();
		for (const g of GROUPS) {
			await clickTab(g.id);
			expect(cards()).toEqual(g.features.map((f) => f.id));
			for (const f of g.features) {
				await readMore(f.id);
				expect(root.querySelector(".hel-card-title").textContent).toBe(f.title);
				expect(root.querySelectorAll(".hel-card-body > ul > li").length).toBe(f.points.length);
				await clickTab(g.id); // the open tab returns to the list
			}
		}
	});

	it("reports every screen so Back and Forward walk them", async () => {
		const { tab } = await open();
		await clickTab("agents");
		await readMore("reusable");
		expect(tab.history).toEqual([{}, { page: "agents" }, { page: "agents", feature: "reusable" }]);
		await tab.back();
		expect(cards()).toEqual(GROUPS[1].features.map((f) => f.id));
		await tab.back();
		expect(root.querySelector(".hel-tab.is-active").dataset.tab).toBe("write");
		await tab.forward();
		await tab.forward();
		expect(root.querySelector(".hel-card-title").textContent).toBe("Reusable agents");
	});

	it("opens a deep link", async () => {
		await open({ params: { page: "build", feature: "design-system" } });
		expect(root.querySelector(".hel-card-title").textContent).toBe("Design System");
	});

	it("falls back to the first group for an unknown page", async () => {
		await open({ params: { page: "nope" } });
		expect(root.querySelector(".hel-tab.is-active").dataset.tab).toBe("write");
	});

	it("opens another app from a feature that links to one", async () => {
		const { tab } = await open({ params: { page: "build", feature: "apps" } });
		const b = [...root.querySelectorAll("button")].find((el) => el.textContent.trim() === "Open Plugin Studio");
		b.click();
		expect(tab.opened).toEqual(["plugin-studio"]);
	});

	it("opens with the intro, whose buttons open the features that answer it", async () => {
		const { tab } = await open();
		const intro = root.querySelector("[data-intro]");
		expect(intro.textContent).toMatch(/Obsidian/);
		expect(intro.textContent).toMatch(/VS Code/);
		expect(intro.textContent).toMatch(/create-helenite/);
		[...intro.querySelectorAll("button")].find((b) => b.textContent.trim() === "The build loop").click();
		await flush();
		expect(tab.current).toEqual({ page: "build", feature: "vibe" });
		await clickTab("agents");
		expect(root.querySelector("[data-intro]")).toBeNull();
	});

	it("opens the Agents tab on the chat over Claude Code, and no point denies the chat", async () => {
		const agents = GROUPS.find((g) => g.id === "agents");
		expect(agents.features[0].id).toBe("chat");
		expect(agents.features[0].open).toBeUndefined();
		for (const f of agents.features) for (const p of f.points) expect(p).not.toMatch(/not a chat imitation/i);
		await open({ params: { page: "agents" } });
		expect(cards()[0]).toBe("chat");
	});

	it("calls only Cloud planned", async () => {
		await open({ params: { page: "build", feature: "publish" } });
		expect(root.textContent).toContain("Cloud: planned");
	});

	it("draws in a sidebar and an embed", async () => {
		for (const placement of ["sidebar", "embed"]) {
			await open({ placement });
			expect(cards().length).toBeGreaterThan(0);
			cleanup(); root.remove(); cleanup = null;
		}
	});
});
