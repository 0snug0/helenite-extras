// The Hub mounted in happy-dom with a fake api: the list, search and filters, an entry's screen, the tab's Back and
// Forward, and the empty, missing and failed states.
import { afterEach, describe, expect, it, vi } from "vitest";
import fixture from "@helenite/registry/fixture";
import mount from "../src/main.jsx";
import { HUB } from "../src/data.js";
import { agoText } from "../src/format.js";
import { hubApi } from "../src/web/web.js";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function fakeApi({ params = {}, index = fixture, fail = 0, openListing } = {}) {
	const history = [];
	const copied = [];
	const opened = [];
	const fetched = [];
	let at = -1;
	let navigate = null;
	let failures = fail;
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
		net: {
			async fetch({ url }) {
				fetched.push(url);
				if (failures-- > 0) throw new Error("offline");
				return { status: 200, headers: {}, json: index, text: JSON.stringify(index) };
			},
		},
		workspace: { openUrl: (url) => { opened.push(url); }, openNote: () => {}, openApp: () => {}, ...(openListing && { openListing }) },
		ui: { notice: () => {}, copy: async (t) => { copied.push(t); }, icons: async () => ({}), menu: async () => null },
	};
	const tab = {
		history, copied, opened, fetched,
		async back() { at -= 1; navigate?.({ ...history[at] }); await flush(); },
		async forward() { at += 1; navigate?.({ ...history[at] }); await flush(); },
	};
	return { api, tab };
}

let cleanup = null;
let root = null;
afterEach(() => { cleanup?.(); root?.remove(); cleanup = root = null; vi.useRealTimers(); });

async function open(options) {
	const { api, tab } = fakeApi(options);
	root = document.body.appendChild(document.createElement("div"));
	cleanup = mount(root, api);
	await flush();
	return tab;
}

const names = () => [...root.querySelectorAll(".ch-list .hel-list-row-title")].map((e) => e.textContent);
const list = () => root.querySelector(".ch-list");
const entry = () => root.querySelector(".ch-entry");
const cardTitles = () => [...entry().querySelectorAll(".hel-card-title")].map((e) => e.textContent);
/** A card's rows: each key and what it says. */
const rows = (title) => {
	const card = [...entry().querySelectorAll(".hel-card")].find((c) => c.querySelector(".hel-card-title").textContent === title);
	return Object.fromEntries([...card.querySelectorAll(".hel-kv-row")].map((r) => [r.querySelector(".hel-kv-key").textContent, r.querySelector(".hel-kv-value").textContent]));
};
const click = async (el) => { el.click(); await flush(); };
const choose = async (label, value) => {
	const select = root.querySelector(`select[aria-label="${label}"]`);
	select.value = value;
	select.dispatchEvent(new Event("change"));
	await flush();
};
const search = async (text) => {
	const input = root.querySelector("input[type=search]");
	input.value = text;
	input.dispatchEvent(new Event("input"));
	await new Promise((r) => setTimeout(r, 350));
	await flush();
};

describe("Community Hub", () => {
	it("lists the registry from its site, with badge, date and chips", async () => {
		const tab = await open();
		expect(tab.fetched).toEqual([`${HUB}index.json`]);
		expect([...names()].sort()).toEqual(["Kanban", "Media", "Quiet", "Reading Tracker with a very long name that has to be cut"]);
		const media = root.querySelector('[data-id="media"]');
		expect(media.querySelector(".hel-badge").textContent).toBe("Official");
		expect(media.querySelector(".hel-list-row-meta").textContent).toBe(agoText(fixture.entries.find((e) => e.id === "media").released));
		expect(media.classList.contains("has-sub-lines")).toBe(true);
		expect([...media.querySelectorAll(".hel-chip")].map((c) => c.textContent)).toEqual(["App", "Network", "Secrets", "Reads notes"]);
		expect([...root.querySelector('[data-id="helenite-kanban"]').querySelectorAll(".hel-chip")].map((c) => c.textContent)).toEqual(["Plugin", "Full access"]);
	});

	it("searches, and filters by kind, category and badge, then says when nothing matches", async () => {
		await open();
		await search("boards");
		expect(names()).toEqual(["Kanban"]);
		await search("");
		await click([...root.querySelectorAll(".hel-segment")].find((b) => b.textContent === "Apps"));
		expect(names().length).toBe(2);
		await choose("Category", "Media");
		expect(names()).toEqual(["Media"]);
		await choose("Badge", "community");
		expect(names()).toEqual([]);
		expect(list().querySelector(".hel-empty").textContent).toBe("No matching entries.");
		expect(root.querySelector("input[type=search]")).toBeTruthy();
	});

	it("sorts by newest version, then by name, and keeps the sort through an entry", async () => {
		const [base] = fixture.entries;
		const at = (name, released) => ({ ...base, id: name.toLowerCase(), name, released });
		const tab = await open({ index: { ...fixture, entries: [at("Ant", null), at("Bee", "2026-01-01T00:00:00Z"), at("Cat", "2026-03-01T00:00:00Z"), at("Dog", "2026-03-01T00:00:00Z")] } });
		expect(names()).toEqual(["Cat", "Dog", "Bee", "Ant"]);
		expect(root.querySelector('[data-id="ant"] .hel-list-row-meta').textContent).toBe(`v${base.version}`);
		await choose("Sort", "name");
		expect(names()).toEqual(["Ant", "Bee", "Cat", "Dog"]);
		await click(root.querySelector('[data-id="ant"]'));
		await tab.back();
		expect(root.querySelector('select[aria-label="Sort"]').value).toBe("name");
		expect(names()).toEqual(["Ant", "Bee", "Cat", "Dog"]);
	});

	it("counts the missing license on a Community row, not on an Official one", async () => {
		const findings = [{ level: "warn", rule: "no-license", message: "The repository has no license." }];
		const [base] = fixture.entries;
		await open({ index: { ...fixture, entries: ["official", "community"].map((badge) => ({ ...base, id: badge, name: badge, badge, findings })) } });
		const warned = (id) => root.querySelector(`[data-id="${id}"]`).textContent.includes("1 warning");
		expect([warned("official"), warned("community")]).toEqual([false, true]);
	});

	it("hides a menu with one choice, and clears the filters but not the sort", async () => {
		const [base] = fixture.entries;
		await open({ index: { ...fixture, entries: [{ ...base, categories: ["Writing"] }] } });
		expect(root.querySelector('select[aria-label="Category"]')).toBeNull();
		expect(root.querySelector('select[aria-label="Badge"]')).toBeNull();
		await choose("Sort", "name");
		await search("nothing like it");
		await click([...list().querySelectorAll("button")].find((b) => b.textContent === "Clear filters"));
		expect(names()).toEqual([base.name]);
		expect(root.querySelector("input[type=search]").value).toBe("");
		expect(root.querySelector('select[aria-label="Sort"]').value).toBe("name");
	});

	it("offers no button on an empty registry", async () => {
		await open({ index: { ...fixture, entries: [] } });
		expect(list().querySelector(".hel-empty").textContent).toBe("Nothing is listed yet.");
		expect([...list().querySelectorAll("button")].some((b) => b.textContent === "Clear filters")).toBe(false);
	});

	it("leaves a retired entry and its category out of the list and filters", async () => {
		const retired = { ...fixture.entries[1], id: "old", name: "Old", categories: ["Gone"], deprecated: true };
		await open({ index: { ...fixture, entries: [fixture.entries[0], fixture.entries[1], retired] } });
		expect([...names()].sort()).toEqual(["Kanban", "Media"]);
		expect(root.querySelector('select[aria-label="Category"]').textContent).not.toContain("Gone");
	});

	it("walks the list and an entry with the tab's Back and Forward, keeping the filters", async () => {
		const tab = await open();
		await choose("Badge", "official");
		await click(root.querySelector('[data-id="media"]'));
		expect(tab.history).toEqual([{}, { page: "entry", id: "media" }]);
		expect(list().hidden).toBe(true);
		expect(entry().querySelector("h2").textContent).toBe("Media");
		await tab.back();
		expect(list().hidden).toBe(false);
		expect(entry()).toBeNull();
		expect(names()).toEqual(["Kanban", "Media"]);
		await tab.forward();
		expect(entry().querySelector("h2").textContent).toBe("Media");
		expect([...root.querySelectorAll("button")].some((b) => /back/i.test(`${b.textContent} ${b.getAttribute("aria-label")}`))).toBe(false);
	});

	it("shows how to use an entry and its versions, then its signals in Security and Health", async () => {
		const tab = await open({ params: { page: "entry", id: "media" } });
		expect(cardTitles()).toEqual(["How to use it", "Versions", "Security", "Health"]);
		expect(rows("Security")).toEqual({
			"Asks for": "Reads notes (50_Personal/**)",
			"Network and secrets": "Network: api.themoviedb.org, localhost:7878Secrets: RADARR_API_KEY",
			Checks: "1 warning",
			"Vulnerable dependencies": "None",
			"Built from source here": "Yes",
			"Reviewed version": "0.4.0",
		});
		expect(Object.keys(rows("Health"))).toEqual(["Works with Helenite", "Last release", "Open issues", "Last commit", "License", "Size"]);
		expect(rows("Health")).toMatchObject({ "Works with Helenite": "Every version", "Open issues": "Not checked", Size: "212 KB" });
		expect(entry().textContent).toContain("No license file");
		expect(entry().textContent).not.toMatch(/score|installs/i);
		expect(entry().textContent).toContain("search “Media”");
		await click(entry().querySelector('[aria-label="Open the source"]'));
		await click(entry().querySelector('[aria-label="Copy link"]'));
		expect(tab.opened).toEqual(["https://github.com/0snug0/helenite-extras/tree/main/templates/movie-tv/Apps/Media"]);
		expect(tab.copied).toEqual([`${HUB}?page=entry&id=media`]);
	});

	it("leaves out a card with nothing in it and warns about full access", async () => {
		await open({ params: { page: "entry", id: "helenite-kanban" } });
		expect(cardTitles()).toEqual(["Security", "Health"]);
		expect(entry().textContent).toContain("Full access:");
		expect(rows("Security")["Asks for"]).toBe("Full access");
		expect(rows("Health")["Works with Helenite"]).toBe("0.1 and later: current");
	});

	it("says what the current Helenite is when the range leaves it out, and names what is vulnerable or undeclared", async () => {
		await open({ params: { page: "entry", id: "reading-tracker" } });
		expect(rows("Health")).toMatchObject({ "Works with Helenite": "1.0 and later, below 2.0: not the current 0.1.0", "Open issues": "7" });
		expect(rows("Security")).toMatchObject({ "Network and secrets": "Network: found in the code, not declared", "Vulnerable dependencies": "left-pad@1.0.0", "Built from source here": "Not checked" });
	});

	it("says Not checked for every signal an entry lacks", async () => {
		await open({ params: { page: "entry", id: "quiet-theme" } });
		expect(rows("Security")).toEqual({ "Asks for": "Nothing", "Network and secrets": "None declared, none found", Checks: "Passed", "Vulnerable dependencies": "Not checked", "Built from source here": "Not checked", "Reviewed version": "Not checked" });
		expect(rows("Health")).toMatchObject({ "Works with Helenite": "Every version", "Last release": "Not checked", "Open issues": "Not checked", "Last commit": "Not checked", License: "None" });
		// An index from before the signals, or an entry with no health at all, draws the same rows.
		const bare = { ...fixture.entries[0], health: undefined };
		cleanup(); root.remove();
		await open({ params: { page: "entry", id: bare.id }, index: { ...fixture, entries: [bare] } });
		expect(rows("Health")).toMatchObject({ "Works with Helenite": "Not checked", Size: "Not checked" });
	});

	it("stops a long README before its second heading and shows the rest on Show more", async () => {
		await open({ params: { page: "entry", id: "media" } });
		const read = entry().querySelector(".ch-read");
		const more = [...read.querySelectorAll("button")].at(-1);
		expect(read.textContent).toContain("Pick a film");
		expect(read.querySelector("h3").parentElement.hidden).toBe(true);
		expect(read.textContent).not.toContain("pages/home/index.js");
		await click(more);
		expect(read.querySelector("h3").parentElement.hidden).toBe(false);
		expect([more.textContent, more.getAttribute("aria-expanded")]).toEqual(["Show less", "true"]);
		await click(more);
		expect(read.querySelector("h3").parentElement.hidden).toBe(true);
	});

	it("shows five versions, then the older ones on Show more", async () => {
		const changelog = Array.from({ length: 8 }, (_, i) => ({ version: `0.${8 - i}.0`, date: null, notes: i ? "" : "Newest." }));
		await open({ params: { page: "entry", id: "media" }, index: { ...fixture, entries: [{ ...fixture.entries[1], changelog }] } });
		const versions = [...entry().querySelectorAll(".hel-card")].find((c) => c.querySelector(".hel-card-title").textContent === "Versions");
		const visible = () => [...versions.querySelectorAll(".hel-list-row-title")].filter((r) => !r.closest("[hidden]")).map((r) => r.textContent);
		expect(visible()).toEqual(["0.8.0", "0.7.0", "0.6.0", "0.5.0", "0.4.0"]);
		await click(versions.querySelector("button"));
		expect(visible().length).toBe(8);
	});

	it("loads an index from before READMEs", async () => {
		const { readme: _, ...old } = fixture.entries[1];
		await open({ params: { page: "entry", id: "media" }, index: { ...fixture, entries: [old] } });
		expect(cardTitles()).toEqual(["Versions", "Security", "Health"]);
	});

	it("tells how to copy an app from another repository by hand", async () => {
		await open({ params: { page: "entry", id: "reading-tracker" } });
		expect(entry().textContent).toContain("Helenite cannot install this yet.");
	});

	describe("Install", () => {
		const params = (id) => ({ page: "entry", id });
		const actions = () => [...entry().querySelectorAll(".ch-actions button")];
		const install = () => actions().find((b) => b.textContent === "Install");
		const says = (text) => entry().textContent.includes(text);

		it("is the last button, opens Community plugins on the item and takes the place of the sentence", async () => {
			for (const [id, kind] of [["helenite-kanban", "plugin"], ["media", "app"], ["quiet-theme", "theme"]]) {
				const openListing = vi.fn(async () => true);
				await open({ params: params(id), openListing });
				expect(actions().at(-1)).toBe(install());
				expect(says("To install")).toBe(false);
				await click(install());
				expect(openListing.mock.calls).toEqual([[kind, id]]);
				expect(install()).toBeTruthy();
				cleanup(); root.remove();
			}
		});

		it("is not there on the website or in an older Helenite, which keep the sentence", async () => {
			await open({ params: params("media") });
			expect(install()).toBeUndefined();
			expect(says("To install: in Helenite, open Community plugins")).toBe(true);
			expect(hubApi().workspace.openListing).toBeUndefined();
		});

		it("is not there for an app from another repository", async () => {
			await open({ params: params("reading-tracker"), openListing: async () => true });
			expect(install()).toBeUndefined();
			expect(says("Helenite cannot install this yet.")).toBe(true);
		});

		it("gives way to the sentence when the window does not open", async () => {
			vi.spyOn(console, "warn").mockImplementation(() => {});
			for (const openListing of [async () => false, async () => { throw new Error("denied"); }]) {
				await open({ params: params("media"), openListing });
				await click(install());
				expect(install()).toBeUndefined();
				expect(says("search “Media”")).toBe(true);
				cleanup(); root.remove();
			}
			vi.restoreAllMocks();
		});

		it("is not there for a retired item, and neither is the sentence", async () => {
			const retired = { ...fixture.entries.find((e) => e.id === "media"), deprecated: true };
			await open({ params: params("media"), index: { ...fixture, entries: [retired] }, openListing: async () => true });
			expect(install()).toBeUndefined();
			expect(says("Retired:")).toBe(true);
			expect(says("To install")).toBe(false);
		});
	});

	it("draws author text as text, and only the site's own https screenshots", async () => {
		const bad = { ...fixture.entries[1], name: "<img src=x onerror=alert(1)>", screenshots: [`${HUB}screenshots/media/1.png`, "https://elsewhere.example/a.png", "javascript:alert(1)"] };
		await open({ params: { page: "entry", id: "media" }, index: { ...fixture, entries: [bad] } });
		expect(entry().querySelector("h2").textContent).toBe(bad.name);
		expect([...entry().querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual([`${HUB}screenshots/media/1.png`]);
	});

	it("says when an entry is not on the Hub", async () => {
		await open({ params: { page: "entry", id: "nope" } });
		expect(entry().querySelector(".hel-empty").textContent).toBe("This entry is not on the Hub.");
	});

	it("offers to try again when the list cannot be loaded", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		await open({ fail: 1 });
		expect(list().querySelector(".hel-error-text").textContent).toBe("The Hub's list could not be loaded.");
		expect(root.querySelector("input[type=search]")).toBeTruthy();
		await click(list().querySelector(".hel-error button"));
		expect(names().length).toBe(4);
		vi.restoreAllMocks();
	});
});
