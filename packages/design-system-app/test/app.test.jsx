// The app mounted in happy-dom with a fake host api: every demo draws without an error, the route follows the pages
// and components (so the tab's Back and Forward buttons have entries to walk), and a deep link lands where it says.
import { installObsidianDom } from "@helenite/ui-kit";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import mount from "../src/main.jsx";
import { SECTIONS } from "../src/sections.generated.js";
import { groupOf, groupTokens, swatchKind } from "../src/tokens.js";
import { matching } from "../src/pages/Components.jsx";

beforeAll(() => installObsidianDom(window));

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 4) => {
	for (let i = 0; i < n; i++) await tick();
};

/** A fake api: records what the app reports to the tab, and lets the test send Back/Forward or a deep link. */
function fakeApi({ params = {}, placement = "tab", saved } = {}) {
	const pages = [];
	let navigate = null;
	const store = new Map(saved ? [["shell:last", saved]] : []);
	const api = {
		view: {
			params,
			placement,
			page: (p, o) => pages.push({ ...p, replace: Boolean(o?.replace) }),
			onNavigate: (fn) => ((navigate = fn), () => (navigate = null)),
		},
		store: { get: async (k) => store.get(k), set: async (k, v) => void store.set(k, v) },
		ui: { notice: async () => {}, menu: async () => null, confirm: async () => false, icon: async () => null, copy: async () => {} },
		secrets: { prompt: async () => true },
		workspace: { openUrl: () => {} },
	};
	return { api, pages, store, navigate: (p) => navigate?.(p) };
}

let unmount = null;
let root = null;
afterEach(() => {
	unmount?.();
	root?.remove();
	unmount = root = null;
});
async function open(o) {
	const host = fakeApi(o);
	root = document.body.createDiv();
	unmount = mount(root, host.api);
	await settle();
	return host;
}
const danger = (where = root) => where.querySelector(".ds-stage .ds-run-error");
const activeEntry = () => root.querySelector(".ds-toc .hel-toc-item.is-active")?.textContent;
const section = (id) => root.querySelector(`.ds-scroll > .ds-section[data-section="${id}"]`);

describe("Components", () => {
	test("draws every component on one page, opens on the first and names it in the route, replacing the first entry", async () => {
		const host = await open();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Components");
		expect([...root.querySelectorAll(".ds-scroll > .ds-section")].map((x) => x.dataset.section)).toEqual(SECTIONS.map((x) => x.id));
		expect(activeEntry()).toBe(SECTIONS[0].title);
		expect(host.pages.at(-1)).toEqual({ page: "components", section: SECTIONS[0].id, replace: true });
	});

	test("Back and Forward walk the components and the pages", async () => {
		const host = await open({ params: { section: "buttons" } });
		host.navigate({ page: "components", section: "tables" });
		await settle();
		expect(activeEntry()).toBe("Tables");
		host.navigate({ page: "tokens", section: "tables" });
		await settle();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Tokens");
		expect(root.querySelector(".ds-page:not([hidden]) .ds-tokens")).not.toBeNull();
		host.navigate({ page: "components", section: "buttons" });
		await settle();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Components");
		expect(activeEntry()).toBe("Buttons");
	});

	test("picking a tab or an entry in the contents adds a history entry", async () => {
		const host = await open({ params: { section: "buttons" } });
		root.querySelector('.ds-toc .hel-toc-item[data-id="tables"]').click();
		await settle();
		expect(host.pages.at(-1)).toEqual({ page: "components", section: "tables", replace: false });
		expect(activeEntry()).toBe("Tables");
		root.querySelector('.hel-tab[data-tab="tokens"]').click();
		await settle();
		expect(host.pages.at(-1)).toEqual({ page: "tokens", section: "tables", replace: false });
	});

	test("with no route, returns to where the tab was left", async () => {
		const host = await open({ saved: { page: "components", section: "meters" } });
		expect(activeEntry()).toBe("Meters");
		expect(host.pages.at(-1)).toMatchObject({ section: "meters", replace: true });
	});

	test("an edited demo that fails shows the error in its preview, and Reset brings the original back", async () => {
		await open({ params: { section: "buttons" } });
		const buttons = section("buttons");
		const box = buttons.querySelector("textarea");
		box.value = "ui.nope(el);";
		box.dispatchEvent(new Event("input"));
		const [run, reset] = buttons.querySelectorAll(".hel-toolbar[aria-label='Code actions'] button");
		run.click();
		// happy-dom cannot import a blob: module, so the import itself fails; either way the preview says so
		await vi.waitFor(() => expect(danger(buttons)).not.toBeNull(), { timeout: 4000 });
		expect(danger(section("tables"))).toBeNull();
		reset.click();
		await settle();
		expect(danger(buttons)).toBeNull();
		expect(box.value).toBe(SECTIONS.find((x) => x.id === "buttons").code);
	});

	test("the contents is a panel that folds and hides, and is kept so", async () => {
		const host = await open();
		const toc = () => root.querySelector(".ds-toc .hel-toc");
		expect(toc().classList.contains("is-panel")).toBe(true);
		expect(root.querySelector(".ds-toc-search input")).not.toBeNull();
		toc().querySelector(".hel-toc-toggle").click();
		await settle();
		expect(toc().querySelector(".hel-toc-list").hidden).toBe(true);
		expect(root.querySelector(".ds-toc-search")).toBeNull();
		expect(host.store.get("toc")).toEqual({ collapsed: true, hidden: false });
		toc().querySelector(".hel-toc-toggle").click();
		await settle();
		toc().querySelector('.hel-toc-head .hel-button[aria-label="Hide contents"]').click();
		await settle();
		expect(toc().classList.contains("is-ticks")).toBe(true);
		expect(toc().querySelectorAll(".hel-toc-tick")).toHaveLength(SECTIONS.length);
		expect(host.store.get("toc")).toEqual({ collapsed: false, hidden: true });
		toc().querySelector('.hel-toc-head .hel-button[aria-label="Show contents"]').click();
		await settle();
		expect(toc().classList.contains("is-panel")).toBe(true);
	});

	test("a hidden contents stays hidden when the app opens again", async () => {
		root = document.body.createDiv();
		const host = fakeApi();
		host.store.set("toc", { collapsed: false, hidden: true });
		unmount = mount(root, host.api);
		await settle();
		expect(root.querySelector(".ds-toc .hel-toc.is-ticks")).not.toBeNull();
	});

	test("the filter narrows the panel's entries", async () => {
		await open();
		const input = root.querySelector(".ds-toc-search input");
		input.value = "table";
		input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		await settle();
		const shown = [...root.querySelectorAll(".ds-toc .hel-toc-item")].map((e) => e.dataset.id);
		expect(shown).toEqual(matching("table").map((x) => x.id));
	});
});

describe("Components on a narrow page", () => {
	let width;
	beforeAll(() => {
		width = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, "clientWidth");
		Object.defineProperty(window.HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 400 });
	});
	afterAll(() => {
		if (width) Object.defineProperty(window.HTMLElement.prototype, "clientWidth", width);
		else delete window.HTMLElement.prototype.clientWidth;
	});

	test("the contents is a column of ticks with the full list over them, and no way to show a panel", async () => {
		await open({ params: { section: "tables" } });
		const toc = root.querySelector(".ds-toc .hel-toc");
		expect(toc.classList.contains("is-ticks")).toBe(true);
		expect(toc.querySelector(".hel-toc-tick.is-active").dataset.id).toBe("tables");
		expect(toc.querySelectorAll(".hel-toc-item")).toHaveLength(SECTIONS.length);
		expect(toc.querySelector(".hel-toc-head .hel-button")).toBeNull();
		expect(root.querySelector(".ds-toc-search")).toBeNull();
	});
});

describe("every demo", () => {
	let page = null;
	beforeAll(async () => {
		page = document.body.createDiv();
		page.stop = mount(page, fakeApi().api);
		await settle();
	});
	afterAll(() => {
		page.stop();
		page.remove();
	});
	test.each(SECTIONS.map((s) => [s.id, s]))("%s draws without an error", (id, s) => {
		const el = page.querySelector(`.ds-section[data-section="${id}"]`);
		expect(el.querySelector(".hel-card-title")?.textContent).toBe(s.title);
		expect(el.querySelector(".ds-stage").childElementCount).toBeGreaterThan(0);
		expect(el.querySelector(".ds-run-error")?.textContent ?? null).toBeNull();
	});
});

describe("Tokens", () => {
	test("deep link to the tokens page", async () => {
		await open({ params: { page: "tokens" } });
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Tokens");
		expect(root.querySelector(".ds-tokens .hel-table")).not.toBeNull();
	});

	test("tokens are grouped, filtered and previewed by kind", () => {
		expect(groupOf("--background-primary", "#fff")).toBe("Colours");
		expect(groupOf("--size-4-2", "8px")).toBe("Spacing and sizes");
		expect(groupOf("--radius-s", "4px")).toBe("Radius");
		expect(groupOf("--font-ui-small", "13px")).toBe("Typography");
		expect(groupOf("--shadow-s", "0 1px 2px x")).toBe("Shadows");
		expect(swatchKind({ name: "--font-weight", value: "500", group: "Typography" })).toBe("font-weight");
		expect(swatchKind({ name: "--z-index", value: "3", group: "Other" })).toBeNull();
		const values = { "--size-4-2": "8px", "--radius-s": "4px", "--empty": "" };
		const all = groupTokens(Object.keys(values), (n) => values[n]);
		expect(all.total).toBe(2);
		expect(all.groups.map((g) => g.title)).toEqual(["Spacing and sizes (1)", "Radius (1)"]);
		expect(groupTokens(Object.keys(values), (n) => values[n], { query: "radius" }).total).toBe(1);
		expect(groupTokens(Object.keys(values), (n) => values[n], { only: "Colours" }).groups).toEqual([]);
	});
});

test("the component filter matches titles and ids", () => {
	expect(matching("").length).toBe(SECTIONS.length);
	expect(matching("BUTTON").map((s) => s.id)).toContain("buttons");
	expect(matching("zzz")).toEqual([]);
});
