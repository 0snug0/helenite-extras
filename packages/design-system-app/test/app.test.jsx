// The app mounted in happy-dom with a fake host api: every demo draws without an error, the route follows the pages
// and components (so the tab's Back and Forward buttons have entries to walk), and a deep link lands where it says.
import { installObsidianDom } from "@helenite/ui-kit";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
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
const danger = () => root.querySelector(".ds-stage .ds-run-error");

describe("Components", () => {
	test("opens on the first component and names it in the route, replacing the first entry", async () => {
		const host = await open();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Components");
		expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe(SECTIONS[0].title);
		expect(host.pages.at(-1)).toEqual({ page: "components", section: SECTIONS[0].id, replace: true });
	});

	test.each(SECTIONS.map((s) => [s.id, s]))("%s draws without an error", async (id) => {
		const host = await open({ params: { section: id } });
		const s = SECTIONS.find((x) => x.id === id);
		expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe(s.title);
		expect(root.querySelector(".ds-stage").childElementCount).toBeGreaterThan(0);
		expect(danger()?.textContent ?? null).toBeNull();
		expect(host.pages.length).toBeGreaterThanOrEqual(1);
	});

	test("Back and Forward walk the components and the pages", async () => {
		const host = await open({ params: { section: "buttons" } });
		host.navigate({ page: "components", section: "tables" });
		await settle();
		expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe("Tables");
		host.navigate({ page: "tokens", section: "tables" });
		await settle();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Tokens");
		expect(root.querySelector(".ds-page:not([hidden]) .ds-tokens")).not.toBeNull();
		host.navigate({ page: "components", section: "buttons" });
		await settle();
		expect(root.querySelector(".hel-tab.is-active")?.textContent).toBe("Components");
		expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe("Buttons");
	});

	test("picking a tab adds a history entry", async () => {
		const host = await open({ params: { section: "buttons" } });
		root.querySelector('.hel-tab[data-tab="tokens"]').click();
		await settle();
		expect(host.pages.at(-1)).toEqual({ page: "tokens", section: "buttons", replace: false });
	});

	test("with no route, returns to where the tab was left", async () => {
		const host = await open({ saved: { page: "components", section: "meters" } });
		expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe("Meters");
		expect(host.pages.at(-1)).toMatchObject({ section: "meters", replace: true });
	});

	test("an edited demo that fails shows the error in its preview, and Reset brings the original back", async () => {
		await open({ params: { section: "buttons" } });
		const box = root.querySelector(".ds-demo textarea");
		box.value = "ui.nope(el);";
		box.dispatchEvent(new Event("input"));
		const [run, reset] = root.querySelectorAll(".ds-demo .hel-toolbar[aria-label='Code actions'] button");
		run.click();
		await settle(10);
		// happy-dom cannot import a blob: module, so the import itself fails; either way the preview says so
		expect(danger()).not.toBeNull();
		reset.click();
		await settle();
		expect(danger()).toBeNull();
		expect(box.value).toBe(SECTIONS[0].code);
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
