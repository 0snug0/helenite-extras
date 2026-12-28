// "New in the docs" in the mounted app: the first run, the button and its list, reading a page, a failing store, and
// where it is off.
import { afterEach, describe, expect, it } from "vitest";
import * as site from "docs:site";
import mount from "../src/main.jsx";

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
let cleanup = null;
let root = null;
const close = () => { cleanup?.(); root?.remove(); cleanup = null; };
afterEach(close);

async function open({ data = {}, fail = false, placement = "tab", web } = {}) {
	close();
	const history = [{}];
	let at = 0;
	let navigate = null;
	const down = () => { if (fail) throw new Error("no store"); };
	const api = {
		view: {
			params: {}, placement, web,
			page(p, { replace } = {}) {
				if (JSON.stringify(history[at]) === JSON.stringify(p)) return;
				if (replace) history[at] = { ...p };
				else { history.splice(at + 1); history.push({ ...p }); at += 1; }
			},
			onNavigate(cb) { navigate = cb; return () => {}; },
		},
		store: { get: async (k) => { down(); return structuredClone(data[k]); }, set: async (k, v) => { down(); data[k] = structuredClone(v); } },
		workspace: {}, ui: { notice: () => {} },
	};
	root = document.body.appendChild(document.createElement("div"));
	cleanup = mount(root, api);
	await flush();
	return { data, back: async () => { at -= 1; navigate({ ...history[at] }); await flush(); }, current: () => history[at] };
}

const button = () => root.querySelector('[aria-label^="New in the docs"]:is(button)');
const click = async (el) => { el.click(); await flush(); };
const rows = () => [...root.querySelectorAll(".hdocs-news .hel-list-row-title")].map((e) => e.textContent);
const dots = () => [...root.querySelectorAll(".hel-toc-item.has-dot")].map((e) => e.dataset.id);

// A page of the first tab other than the one the docs open on, with a heading that counts.
const target = site.pages.slice(1).find((p) => p.headings.length > 1 && !/open it|settings|limits|related/i.test(p.headings[0].text));
const older = (data) => {
	const stored = data["docs:seen"];
	stored.pages[target.path] = stored.pages[target.path].filter((id) => id !== target.headings[0].id);
	return data;
};

describe("New in the docs", () => {
	it("stores everything as seen on the first run, and says nothing is new", async () => {
		const { data } = await open();
		expect(Object.keys(data["docs:seen"].pages)).toHaveLength(site.pages.length);
		expect(root.querySelector(".hel-count-badge").hidden).toBe(true);
		await click(button());
		expect(root.querySelector(".hdocs-news").textContent).toMatch(/^Nothing new since \d+ \w+$/);
		expect(button().getAttribute("aria-pressed")).toBe("true");
		await click(button());
		expect(root.querySelector(".hdocs-news")).toBeNull();
	});

	it("counts, dots and lists a new heading, and drops it once its page was opened; Back returns", async () => {
		const first = await open();
		const app = await open({ data: older(first.data) });
		expect(button().getAttribute("aria-label")).toBe("New in the docs, 1 new");
		expect(dots()).toEqual([target.path]);
		await click(button());
		expect(app.current()).toMatchObject({ new: "new" });
		expect(rows()).toEqual([target.headings[0].text]);
		await click(root.querySelector(".hdocs-news .hel-list-row"));
		expect(app.current()).toEqual({ page: target.path, at: target.headings[0].id });
		expect(dots()).toEqual([]);
		expect(root.querySelector(".hel-count-badge").hidden).toBe(true);
		expect(app.data["docs:seen"].pages[target.path]).toContain(target.headings[0].id);
		await app.back();
		expect(root.querySelector(".hdocs-news").textContent).toMatch(/Nothing new since/);
	});

	it("marks all as read", async () => {
		const first = await open();
		const app = await open({ data: older(first.data) });
		await click(button());
		await click(root.querySelector('[aria-label="Mark all as read"]'));
		expect(rows()).toEqual([]);
		expect(app.data["docs:seen"].pages[target.path]).toContain(target.headings[0].id);
	});

	it("still draws the docs when the store fails", async () => {
		await open({ fail: true });
		expect(root.querySelector(".hdocs-page")).not.toBeNull();
		await click(button());
		expect(root.querySelector(".hdocs-news").textContent).toBe("Nothing new");
	});

	it("is off in a note's embed and in the web export", async () => {
		for (const opts of [{ placement: "embed" }, { web: true }]) {
			const { data } = await open(opts);
			expect(button()).toBeNull();
			expect(data).toEqual({});
		}
	});
});
