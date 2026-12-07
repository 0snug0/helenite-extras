// The web target: the shim keeps the route in the URL hash and the store in localStorage, and the same app mounts
// with it, so Back and Forward are the browser's own.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import mount from "../src/main.jsx";
import { createWebApi, formatHash, parseHash } from "../web/shim.js";
import { applyScheme, chosenScheme, saveScheme } from "../web/theme.js";

const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

// Some Node versions leave happy-dom without a working localStorage: give the window a Map-backed one.
if (!window.localStorage || typeof window.localStorage.clear !== "function") {
	const data = new Map();
	const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, String(v)); }, removeItem: (k) => { data.delete(k); }, clear: () => data.clear() };
	Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
}

beforeEach(() => { window.history.replaceState(null, "", "/"); localStorage.clear(); });

describe("shim", () => {
	it("round-trips the route through the hash", () => {
		expect(formatHash({ page: "agents", feature: "reusable" })).toBe("#page=agents&feature=reusable");
		expect(formatHash({})).toBe("");
		expect(parseHash("#page=agents&feature=reusable")).toEqual({ page: "agents", feature: "reusable" });
		expect(parseHash("")).toEqual({});
	});

	it("reads the first screen from the address and reports screens to the history", () => {
		window.history.replaceState(null, "", "/#page=build");
		const api = createWebApi({ win: window });
		expect(api.view.params).toEqual({ page: "build" });
		const before = window.history.length;
		api.view.page({ page: "build" }); // what it is already on adds nothing
		expect(window.history.length).toBe(before);
		api.view.page({ page: "ship" });
		expect(window.location.hash).toBe("#page=ship");
		expect(window.history.length).toBe(before + 1);
		api.view.page({ page: "agents" }, { replace: true });
		expect(window.history.length).toBe(before + 1);
		expect(window.location.hash).toBe("#page=agents");
		api.dispose();
	});

	it("tells the app when Back or a link changes the address", () => {
		const api = createWebApi({ win: window });
		const seen = [];
		const off = api.view.onNavigate((p) => seen.push(p));
		window.location.hash = "#page=ship";
		window.dispatchEvent(new Event("hashchange"));
		expect(seen.at(-1)).toEqual({ page: "ship" });
		off();
		api.dispose();
	});

	it("stores values in localStorage, and works without it", async () => {
		const api = createWebApi({ win: window, appId: "t" });
		await api.store.set("k", { a: 1 });
		expect(localStorage.getItem("t:k")).toBe('{"a":1}');
		expect(await api.store.get("k")).toEqual({ a: 1 });
		expect(await api.store.get("missing")).toBeUndefined();
		const blocked = createWebApi({ win: { ...window, localStorage: undefined, addEventListener: () => {}, removeEventListener: () => {}, location: window.location } });
		await blocked.store.set("k", 2);
		expect(await blocked.store.get("k")).toBe(2);
	});

	it("opens links in a new tab and says vault-only calls are not available", () => {
		const opened = [];
		const notes = [];
		const api = createWebApi({ win: Object.assign(Object.create(window), { open: (...a) => opened.push(a), addEventListener: () => {}, removeEventListener: () => {} }), notice: (t) => notes.push(t) });
		api.workspace.openUrl("https://example.com");
		expect(opened[0].slice(0, 2)).toEqual(["https://example.com", "_blank"]);
		expect(api.workspace.openNote("a.md")).toBe(false);
		expect(api.workspace.openApp("x")).toBe(false);
		expect(notes).toHaveLength(2);
	});

	it("knows the icons the web shell needs", async () => {
		const api = createWebApi({ win: window });
		const got = await api.ui.icons(["sun", "moon", "nope"]);
		expect(Object.keys(got)).toEqual(["sun", "moon"]);
		api.dispose();
	});
});

describe("theme", () => {
	afterEach(() => document.body.classList.remove("theme-light", "theme-dark"));
	it("applies and remembers a scheme", () => {
		expect(applyScheme("light")).toBe("light");
		expect(document.body.classList.contains("theme-light")).toBe(true);
		applyScheme("dark");
		expect(document.body.classList.contains("theme-light")).toBe(false);
		saveScheme("light");
		expect(chosenScheme()).toBe("light");
	});
});

describe("app on the shim", () => {
	let stop; let root; let api;
	afterEach(() => { stop?.(); api?.dispose(); root?.remove(); });
	it("navigates through the address", async () => {
		api = createWebApi({ win: window });
		root = document.createElement("div");
		document.body.append(root);
		stop = mount(root, api);
		await flush();
		root.querySelector('[data-tab="agents"]').click();
		await flush();
		expect(window.location.hash).toBe("#page=agents");
		root.querySelector('[data-feature="harness"] button').click();
		await flush();
		expect(window.location.hash).toBe("#page=agents&feature=harness");
	});

	it("shows a notice instead of opening another app", async () => {
		const notes = [];
		window.history.replaceState(null, "", "/#page=build&feature=apps");
		api = createWebApi({ win: window, notice: (t) => notes.push(t) });
		root = document.createElement("div");
		document.body.append(root);
		stop = mount(root, api);
		await flush();
		[...root.querySelectorAll("button")].find((b) => b.textContent.trim() === "Open Plugin Studio").click();
		expect(notes[0]).toMatch(/Open Helenite/);
	});
});
