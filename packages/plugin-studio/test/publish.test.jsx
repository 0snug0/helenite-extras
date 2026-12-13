// The Publish page in happy-dom with a fake api: each listing status, what the checks say, the form, the message Submit
// sends, and Back and Forward over the project and the edit form.
import { afterEach, describe, expect, it } from "vitest";
import mount from "../src/main.jsx";

const flush = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

const appMd = (version = "2.0.1", extra = "") => `---\nhelenite-app: 1\nid: reading-tracker\nname: Reading Tracker\nversion: ${version}\ndescription: Tracks reading.\nviews:\n  - { id: main, entry: view.js, style: view.css }\nvault: { read: ["Books/**"] }\n${extra}---\n`;
const APP = { "Apps/Reading Tracker/app.md": appMd(), "Apps/Reading Tracker/view.js": "export default () => {};", "Apps/Reading Tracker/view.css": ".a {}", "Apps/Reading Tracker/LICENSE": "MIT" };
const listing = (over = {}) => ({ id: "reading-tracker", name: "Reading Tracker", kind: "app", description: "Tracks reading.", author: "Sam", repo: "sam/reading-tracker", categories: ["Productivity"], version: "2.0.1", ...over });

function fakeApi({ files = APP, params = {}, entries = [], ids = [], offline = false, agent = true } = {}) {
	const store = new Map();
	const history = [];
	let at = -1;
	let navigate = null;
	const asked = [];
	const opened = [];
	const copied = [];
	const api = {
		view: {
			params: { page: "publish", ...params }, placement: "tab",
			page(p, { replace } = {}) {
				if (at >= 0 && JSON.stringify(history[at]) === JSON.stringify(p)) return;
				if (replace && at >= 0) history[at] = { ...p };
				else { history.splice(at + 1); history.push({ ...p }); at = history.length - 1; }
			},
			onNavigate(cb) { navigate = cb; return () => { navigate = null; }; },
		},
		store: { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } },
		vault: {
			list: async (glob) => { const base = glob.slice(0, glob.indexOf("*")); return Object.keys(files).filter((f) => f.startsWith(base)); },
			read: async (path) => { if (!(path in files)) throw new Error("missing"); return files[path]; },
		},
		net: {
			fetch: async ({ url }) => {
				if (offline) throw new Error("offline");
				return { status: 200, json: url.endsWith("community-ids.json") ? ids : { version: 1, entries } };
			},
		},
		agent: { ask: async (text) => { asked.push(text); return agent; } },
		workspace: { openApp: async () => {}, openUrl: (url) => opened.push(url), openNote: () => {} },
		ui: { notice: () => {}, copy: async (text) => { copied.push(text); } },
	};
	const tab = {
		history, asked, opened, copied, store,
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
	return tab;
}
const page = () => root.querySelector('.ps-page[data-page="publish"]');
const callouts = () => [...page().querySelectorAll(".hel-callout")].filter((c) => !c.hidden).map((c) => c.textContent);
const cards = () => [...page().querySelectorAll(".hel-card-title")].map((t) => t.textContent);
const buttonNamed = (text) => [...page().querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const press = async (text) => { buttonNamed(text).click(); await flush(); };
const field = (label) => [...page().querySelectorAll(".hel-field")].find((f) => f.querySelector(".hel-field-label").textContent === label);
const fill = async (label, value) => {
	const control = field(label).querySelector("input, select");
	control.value = value;
	control.dispatchEvent(new Event(control.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
	await flush();
};
const fillAll = async () => {
	await fill("GitHub repository", "sam/reading-tracker");
	await fill("Author", "Sam");
	await fill("Category", "Productivity");
};

describe("Publish", () => {
	it("says a new project is ready, and shows what it asks for and the form", async () => {
		await open();
		expect(callouts()[0]).toBe("Not listed · Ready to submit");
		expect(cards()).toEqual(["Listing"]);
		const facts = page().querySelector(".hel-kv").textContent;
		for (const text of ["Reading Tracker", "2.0.1", "Reads notes"]) expect(facts).toContain(text);
		expect([...field("Category").querySelectorAll("option")].map((o) => o.textContent)).toEqual(["Choose a category", "Productivity", "Writing", "Media", "Developer tools", "Appearance", "Integrations"]);
		// Nothing is marked before Submit or Command.
		expect(page().querySelector(".hel-field.is-invalid")).toBeNull();
	});

	it("marks what the form lacks, and copies and sends nothing until it is filled", async () => {
		const tab = await open();
		await press("Submit");
		expect(tab.asked).toEqual([]);
		expect(field("GitHub repository").textContent).toContain("Required.");
		expect(field("Category").textContent).toContain("Choose a category.");
		await fill("GitHub repository", "reading tracker");
		await press("Command");
		expect(tab.copied).toEqual([]);
		expect(field("GitHub repository").textContent).toContain("Write it as owner/name.");
	});

	it("copies the command and hands the agent the brief, and keeps the fields per project", async () => {
		const tab = await open();
		await fillAll();
		await fill("Screenshot links", "https://example.com/a.png");
		await press("Command");
		const command = "npx -y create-helenite@latest --submit 'Apps/Reading Tracker' --repo 'sam/reading-tracker' --author 'Sam' --category 'Productivity' --screenshot 'https://example.com/a.png'";
		expect(tab.copied).toEqual([command]);
		await press("Submit");
		expect(tab.asked[0]).toContain(command);
		expect(tab.asked[0]).toContain("registry/reading-tracker.json");
		expect(tab.asked[0]).toContain("Ask me before you open the pull request");
		expect(callouts()).toContain("Sent to your agent. Follow it in the chat.");
		await fill("Author", "Sam B");
		expect(callouts()).not.toContain("Sent to your agent. Follow it in the chat.");
		expect(tab.store.get("publish:listing:apps-reading-tracker").author).toBe("Sam B");
	});

	it("says to copy the command when there is no agent", async () => {
		await open({ agent: false });
		await fillAll();
		await press("Submit");
		expect(callouts().at(-1)).toContain("Copy the command and run it instead.");
	});

	it("turns Submit off for a failed check, and keeps Command", async () => {
		await open({ files: { ...APP, "Apps/Reading Tracker/view.js": "const k = 'AKIAABCDEFGHIJKLMNOP';" } });
		expect(callouts()[0]).toBe("Not listed · 1 check to fix before you can submit");
		expect(page().querySelector(".hel-list-row").textContent).toContain("Hard-coded secret");
		expect(page().querySelector(".hel-list-row").textContent).toContain("Failed");
		expect(buttonNamed("Submit").disabled).toBe(true);
		expect(buttonNamed("Command").disabled).toBe(false);
	});

	it("asks for a build when there is source and nothing built from it", async () => {
		await open({ files: { "Projects/x/manifest.json": '{"id":"x","name":"X","version":"1.0.0","description":"d","permissions":[]}', "Projects/x/src/main.ts": "export {}" } });
		expect(page().textContent).toContain("Build the project first.");
		expect(buttonNamed("Submit").disabled).toBe(true);
	});

	it("flags an Obsidian id, but not one that is listed, and says when the ids were not read", async () => {
		const files = { "Projects/dataview/manifest.json": '{"id":"dataview","name":"D","version":"1.0.0","description":"d","permissions":[]}', "Projects/dataview/main.js": "1;" };
		await open({ files, ids: ["dataview"] });
		expect(page().textContent).toContain("Replaces a community plugin");
		cleanup();
		await open({ files, offline: true });
		expect(page().textContent).toContain("dataview: not checked");
	});

	it("shows a listed entry with its author, and opens it on the Hub", async () => {
		const tab = await open({ entries: [listing()] });
		expect(callouts()).toEqual(["Listed at 2.0.1 by Sam"]);
		expect(cards()).toEqual([]);
		await press("View on the Hub");
		expect(tab.opened).toEqual(["https://0snug0.github.io/helenite-extras/?page=entry&id=reading-tracker"]);
	});

	it("says a newer version and a retired entry", async () => {
		await open({ files: { ...APP, "Apps/Reading Tracker/app.md": appMd("2.1.0") }, entries: [listing()] });
		expect(callouts()[0]).toBe("Listed at 2.0.1 by Sam · your folder is 2.1.0. Publish a GitHub release and the Hub picks it up overnight.");
		cleanup();
		await open({ entries: [listing({ deprecated: true })] });
		expect(callouts()[0]).toBe("Retired: its author no longer offers it.");
		expect(buttonNamed("Edit listing")).toBeTruthy();
	});

	it("keeps the checks and the form when the Hub's list cannot be read", async () => {
		await open({ offline: true });
		expect(callouts()[0]).toBe("Could not check whether this is listed. The checks below still work.");
		expect(cards()).toEqual(["Listing"]);
		expect(buttonNamed("Submit").disabled).toBe(false);
	});

	it("walks the edit form and the projects with Back and Forward, and sends only what changed", async () => {
		const tab = await open({ files: { ...APP, "Apps/Other/app.md": "---\nid: other\nname: Other\n---\n" }, entries: [listing({ screenshots: ["https://hub/copy.png"], screenshotSources: ["https://example.com/a.png"] })], params: { project: "apps-reading-tracker" } });
		await press("Edit listing");
		expect(tab.current).toMatchObject({ page: "publish", project: "apps-reading-tracker", edit: "1" });
		expect(field("Screenshot links").querySelector("input").value).toBe("https://example.com/a.png");
		await fill("Author", "Sam B");
		await press("Command");
		expect(tab.copied).toEqual(["npx -y create-helenite@latest --submit 'Apps/Reading Tracker' --author 'Sam B'"]);
		await fill("Screenshot links", "");
		await press("Command");
		expect(tab.copied[1]).toContain("--screenshot ''");
		await tab.back();
		expect(tab.current.edit).toBeUndefined();
		expect(field("Author")).toBeUndefined();
		await tab.forward();
		expect(field("Author").querySelector("input").value).toBe("Sam B");
		const select = page().querySelector("select");
		select.value = "apps-other";
		select.dispatchEvent(new Event("change", { bubbles: true }));
		await flush();
		expect(tab.current).toEqual({ page: "publish", project: "apps-other" });
		await tab.back();
		expect(page().querySelector("select").value).toBe("apps-reading-tracker");
		expect(page().textContent).not.toContain("Back");
	});

	it("lists an item of helenite-extras by folder, with no repository box", async () => {
		const files = {
			"package.json": '{"name":"helenite-extras"}', LICENSE: "MIT",
			"catalog/plugins/kanban/manifest.json": '{"id":"kanban","name":"Kanban","version":"1.2.0","description":"d","author":"Helenite"}',
			"catalog/plugins/kanban/dist/manifest.json": '{"id":"kanban","name":"Kanban","version":"1.2.0"}',
			"catalog/plugins/kanban/dist/main.js": "1;",
		};
		const tab = await open({ files });
		expect(page().textContent).toContain("This repository · catalog/plugins/kanban");
		expect(field("GitHub repository")).toBeUndefined();
		expect(page().textContent).not.toContain("No license file");
		expect(field("Author").querySelector("input").value).toBe("Helenite");
		await fill("Category", "Productivity");
		await press("Command");
		expect(tab.copied).toEqual(["npx -y create-helenite@latest --submit 'catalog/plugins/kanban' --author 'Helenite' --category 'Productivity'"]);
	});

	it("says when there is no project, or nothing to list in one", async () => {
		const tab = await open({ files: {} });
		expect(page().querySelector(".hel-empty").textContent).toContain("No project to publish yet.");
		await press("Create a project");
		expect(tab.current.page).toBe("create");
		cleanup();
		await open({ files: { "templates/t/Apps/A/app.md": appMd() }, params: { project: "templates-t" } });
		expect(callouts()).toEqual(["This folder has nothing to list: it needs an app.md or a manifest.json."]);
	});
});
