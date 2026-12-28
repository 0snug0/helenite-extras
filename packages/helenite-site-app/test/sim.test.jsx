// The Demo page's simulator: the route-to-screen function, and the walkthrough mounted in jsdom with a fake api.
import { afterEach, describe, expect, it, vi } from "vitest";
import mount from "../src/main.jsx";
import { guideOf, nextOf, routeFor, screenOf } from "../src/sim/state.js";

// The public build's address (`build` in content/site.json): empty as shipped.
const release = vi.hoisted(() => ({ url: "" }));
vi.mock("../src/extra/release.js", async (original) => ({ ...(await original()), buildUrl: () => release.url }));

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

describe("screenOf", () => {
	it("starts at the Ideas note", () => {
		expect(screenOf({})).toEqual({ stage: "start", open: "ideas", design: "", more: [] });
	});
	it("falls back to the start for anything unknown", () => {
		expect(screenOf({ stage: "nope", open: "settings", design: "cube", more: "rating" })).toEqual({ stage: "start", open: "ideas", design: "", more: [] });
		expect(screenOf({ stage: "built" }).stage).toBe("asked");
		expect(screenOf({ stage: "asked", open: "ticket" }).open).toBe("session");
		expect(screenOf({ stage: "asked", open: "app" }).open).toBe("session");
		expect(screenOf({ stage: "built", design: "list", more: "unread.x.unread.rating" }).more).toEqual(["unread", "rating"]);
	});
	it("writes only what a screen does not show anyway", () => {
		expect(routeFor(screenOf({}))).toEqual({});
		expect(routeFor({ stage: "built", open: "app", design: "shelf", more: ["rating", "unread"] })).toEqual({ stage: "built", design: "shelf", more: "rating.unread" });
		const route = { stage: "asked", open: "moss", design: "board" };
		expect(routeFor(screenOf(route))).toEqual(route);
	});
	it("says the step and what to click next", () => {
		const at = (route) => [guideOf(screenOf(route)).step, nextOf(screenOf(route))];
		expect(at({})).toEqual([1, "queue"]);
		expect(at({ open: "queue" })).toEqual([2, "new"]);
		expect(at({ open: "ticket" })).toEqual([2, "start"]);
		expect(at({ stage: "asked" })).toEqual([3, "pick"]);
		expect(at({ stage: "asked", design: "list" })).toEqual([4, ""]);
		expect(at({ stage: "built", design: "list" })).toEqual([5, "rating"]);
		expect(at({ stage: "built", design: "list", more: "rating.unread" })).toEqual([5, ""]);
	});
});

function fakeApi(params) {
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
	return { api, history, get current() { return history[at]; }, async back() { at -= 1; navigate?.({ ...history[at] }); await flush(); } };
}

let cleanup = null;
let root = null;
afterEach(() => { cleanup?.(); root?.remove(); cleanup = null; release.url = ""; });

async function open(params = { page: "demo" }) {
	const tab = fakeApi(params);
	root = document.createElement("div");
	document.body.appendChild(root);
	cleanup = mount(root, tab.api);
	await flush();
	return tab;
}
const $ = (key) => root.querySelector(`[data-key="${key}"]`);
const press = async (key) => { $(key).click(); await flush(); };
const guide = () => root.querySelector(".hsim-guide").textContent;
const titles = () => [...root.querySelectorAll(".hsim-main .hel-list-row-title")].map((e) => e.textContent);

describe("the Demo page", () => {
	const last = () => root.querySelector(".hsim-get button");

	it("ends on Read the docs while there is no public build", async () => {
		const tab = await open({ page: "demo", stage: "built", design: "list" });
		expect(last().textContent).toBe("Read the docs");
		expect(last().dataset.href).toBe("/docs/");
		last().click();
		expect(tab.api.workspace.openApp).toHaveBeenCalledWith("helenite-docs");
	});

	it("ends on Get Helenite once there is a public build", async () => {
		release.url = "https://example.com/Helenite.dmg";
		const tab = await open({ page: "demo", stage: "built", design: "list" });
		expect(last().textContent).toBe("Get Helenite");
		last().click();
		await flush();
		expect(tab.current).toEqual({ page: "download" });
	});

	it("walks from the idea to the built app, reporting each step for Back and Forward", async () => {
		const tab = await open();
		expect(guide()).toContain("1 of 5");
		expect($("rail-app")).toBeNull();
		await press("rail-session");
		expect(root.querySelector(".hsim-main").textContent).toContain("Start a ticket in the work queue.");
		await press("rail-queue");
		expect([...root.querySelectorAll(".hsim-main .hel-board-lane-title")].map((e) => e.textContent)).toEqual(["Up next", "Doing", "Done"]);
		await press("new");
		expect(root.querySelector(".hsim-main input").value).toBe("Add a reading list app");
		await press("start");
		expect(guide()).toContain("Pick a design");
		await press("pick-list");
		expect(tab.current).toEqual({ page: "demo", stage: "built", design: "list" });
		expect(titles()).toEqual(["The Quiet Orchard", "A Year of Small Boats", "Field Notes on Moss"]);
		await press("rating");
		expect(root.querySelectorAll(".hsim-main .hel-rating").length).toBe(3);
		await press("unread");
		expect(titles()).toEqual(["The Quiet Orchard", "A Year of Small Boats"]);
		expect($("rating")).toBeNull();
		await tab.back();
		expect(titles().length).toBe(3);
		await tab.back();
		await tab.back();
		expect(guide()).toContain("Pick a design");
	});

	it("draws each design, keeps a changed status, and starts over", async () => {
		for (const design of ["shelf", "board"]) {
			await open({ page: "demo", stage: "built", design });
			const picker = $("status-orchard");
			expect(picker.value).toBe("reading");
			picker.value = "done";
			picker.dispatchEvent(new Event("change", { bubbles: true }));
			await flush();
			await press("rail-files");
			await press("file-orchard");
			expect(root.querySelector(".hsim-note .hel-chip").textContent).toBe("Done");
			root.querySelector('button[aria-label="Start over"]').click();
			await flush();
			expect(guide()).toContain("1 of 5");
			await press("file-orchard");
			expect(root.querySelector(".hsim-note .hel-chip").textContent).toBe("Reading");
			cleanup();
			root.remove();
			cleanup = null;
		}
	});

	it("plays the build line by line, then puts the app in its place", async () => {
		window.matchMedia = () => ({ matches: false });
		vi.useFakeTimers();
		try {
			const tab = fakeApi({ page: "demo", stage: "asked" });
			root = document.createElement("div");
			document.body.appendChild(root);
			cleanup = mount(root, tab.api);
			await vi.advanceTimersByTimeAsync(10);
			expect($("pick-list")).toBeNull();
			await vi.advanceTimersByTimeAsync(3000);
			$("pick-board").click();
			await vi.advanceTimersByTimeAsync(10);
			expect(guide()).toContain("Building it");
			const steps = tab.history.length;
			await vi.advanceTimersByTimeAsync(5000);
			expect(tab.current).toEqual({ page: "demo", stage: "built", design: "board" });
			expect(tab.history.length).toBe(steps);
		} finally {
			vi.useRealTimers();
			delete window.matchMedia;
		}
	});

	it("leaves the simulator's keys behind on another page", async () => {
		const tab = await open({ page: "demo", stage: "built", design: "list" });
		[...root.querySelectorAll(".hsite-bar .hel-tab")].find((t) => t.textContent === "Features").click();
		await flush();
		expect(tab.current).toEqual({ page: "features" });
	});
});
