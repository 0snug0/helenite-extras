// Plugin Studio mounted in happy-dom with a fake api: every page draws, each screen is reported to the tab so Back and
// Forward walk them (pages, guides, the Create form's steps, the checked project), and the form hands a brief to the agent.
import { afterEach, describe, expect, it } from "vitest";
import mount from "../src/main.jsx";

const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

/** A fake app api: a tab whose history records every reported screen and can go back. */
function fakeApi({ params = {}, placement = "tab", files = {} } = {}) {
	const store = new Map();
	const history = [];
	let at = -1;
	let navigate = null;
	const asked = [];
	const api = {
		view: {
			params, placement,
			// Like the host: reporting the screen the tab is already on (what Back just sent) adds no entry.
			page(p, { replace } = {}) {
				if (at >= 0 && JSON.stringify(history[at]) === JSON.stringify(p)) return;
				if (replace && at >= 0) history[at] = { ...p };
				else { history.splice(at + 1); history.push({ ...p }); at = history.length - 1; }
			},
			onNavigate(cb) { navigate = cb; return () => { navigate = null; }; },
		},
		store: { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } },
		vault: {
			list: async (glob) => { const base = glob.replace(/\*\*$/, ""); return Object.keys(files).filter((f) => f.startsWith(base)); },
			read: async (path) => { if (!(path in files)) throw new Error("missing"); return files[path]; },
		},
		agent: { ask: async (text) => { asked.push(text); return true; } },
		workspace: { openApp: async () => {}, openUrl: () => {}, openNote: () => {} },
		ui: { notice: () => {} },
	};
	const tab = {
		history, asked, store,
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
	return { api, tab, root };
}
const clickTab = async (id) => { root.querySelector(`[data-tab="${id}"]`).click(); await flush(); };
const clickButton = async (text) => {
	const b = [...root.querySelectorAll("button")].find((el) => !el.closest("[hidden]") && el.textContent.trim() === text);
	if (!b) throw new Error(`no button "${text}"`);
	b.click();
	await flush();
};
const shown = () => root.querySelector(".ps-page:not([hidden])");
const type = async (label, value) => {
	const field = [...shown().querySelectorAll("label, .hel-field")].map((l) => l.closest(".hel-field") ?? l).find((f) => f.textContent.includes(label));
	const input = field.querySelector("input, textarea");
	input.value = value;
	input.dispatchEvent(new Event("input", { bubbles: true }));
	await flush();
};

describe("Plugin Studio", () => {
	it("opens on Guides, draws a guide's sections, and reports the first screen as a replace", async () => {
		const { tab } = await open();
		expect(shown().dataset.page).toBe("guides");
		expect(shown().querySelectorAll(".hel-card").length).toBeGreaterThan(2);
		expect(tab.history.length).toBe(1);
	});

	it("walks the pages with Back and Forward", async () => {
		const { tab } = await open();
		await clickTab("examples");
		await clickTab("check");
		expect(shown().dataset.page).toBe("check");
		await tab.back();
		expect(shown().dataset.page).toBe("examples");
		await tab.back();
		expect(shown().dataset.page).toBe("guides");
		await tab.forward();
		expect(shown().dataset.page).toBe("examples");
	});

	it("walks the Create form's steps with Back and Forward, keeping what was typed", async () => {
		const { tab } = await open({ params: { page: "create", kind: "app" } });
		expect(tab.current).toMatchObject({ page: "create", kind: "app" });
		await type("Name", "Reading list");
		await clickButton("Next");
		expect(tab.current).toMatchObject({ page: "create", kind: "app", step: "details" });
		await clickButton("Review");
		expect(tab.current.step).toBe("make");
		expect(shown().textContent).toContain("Apps/Reading list");
		await tab.back();
		expect(tab.current.step).toBe("details");
		await tab.back();
		expect(shown().querySelector("input").value).toBe("Reading list");
		await tab.forward();
		await tab.forward();
		await clickButton("Work Queue");
		expect(tab.asked[0]).toContain("queue_add once");
		expect(tab.asked[0]).toContain("kind: \"initiative\"");
		expect(tab.asked[0]).toContain("title: Make the project app Reading list");
		expect(tab.asked[0]).toContain("Create a Helenite project app");
		expect(tab.asked[0]).toContain("--template app-vite");
	});

	it("starts on Not sure yet and walks the idea's three steps with Back and Forward", async () => {
		const { tab } = await open({ params: { page: "create" } });
		const picked = () => shown().querySelector('[role="option"][aria-selected="true"], input[type="radio"]:checked')?.closest("[role=option], label, .hel-choice")?.textContent;
		expect(picked()).toContain("Not sure yet");
		await clickButton("Next");
		expect(tab.current).toMatchObject({ page: "create", kind: "idea", step: "about" });
		const steps = () => [...shown().querySelectorAll("[data-tab]")].map((t) => t.textContent);
		expect(steps()).toEqual(["1. Kind", "2. Idea", "3. Make"]);
		// One label and one box: no step heading, hint or second field.
		expect(shown().querySelector(".hel-section-heading")).toBeNull();
		expect(shown().querySelectorAll(".hel-field").length).toBe(1);
		expect(shown().querySelector(".hel-field-hint")).toBeNull();
		expect(shown().querySelector("textarea").getAttribute("aria-label")).toBe("Describe your idea");
		expect(shown().querySelector(".hel-roll-text").textContent).toMatch(/^I want /);
		await clickButton("Review");
		expect(tab.current.step).toBe("about");
		expect(shown().textContent).toContain("Type your idea first.");
		await type("Describe your idea", "I want to track my movies");
		expect(shown().textContent).not.toContain("Type your idea first.");
		expect(shown().querySelector(".hel-roll-text").hidden).toBe(true);
		await clickButton("Review");
		expect(tab.current.step).toBe("make");
		expect(shown().textContent).toContain("Your agent recommends it");
		expect(shown().textContent).toContain("I want to track my movies");
		for (const none of ["In a terminal", "Load it", "Open it", "The brief it gets"]) expect(shown().textContent).not.toContain(none);
		await tab.back();
		expect(shown().querySelector("textarea").value).toBe("I want to track my movies");
		await tab.forward();
		await clickButton("Quick Create");
		expect(tab.asked[0]).toContain("Load the helenite-idea skill");
		expect(tab.asked[0]).toContain("I want to track my movies");
		expect(tab.asked[0]).not.toContain("queue_add");
		expect(shown().textContent).toContain("Sent to your agent. Follow it in the chat.");
		expect(shown().textContent).not.toContain("Quick Create");
		expect(shown().textContent).not.toContain("Work Queue");
	});

	it("finishes on the step on screen when it was left while the agent was being asked", async () => {
		const { api, tab } = await open({ params: { page: "create" } });
		let answer;
		api.agent.ask = () => new Promise((r) => { answer = r; });
		await clickButton("Next");
		await type("Describe your idea", "I want a habit tracker");
		await clickButton("Review");
		await clickButton("Quick Create");
		await tab.back();
		await tab.forward();
		answer(true);
		await flush();
		expect(shown().textContent).toContain("Sent to your agent.");
		expect(shown().querySelector('[aria-label="Make it"]')).toBeNull();
	});

	it("says what each Make button does when hovered", async () => {
		await open({ params: { page: "create", kind: "app" } });
		await type("Name", "Reading list");
		await clickButton("Next");
		await clickButton("Review");
		const titles = Object.fromEntries([...shown().querySelectorAll('[aria-label="Make it"] button')].map((b) => [b.textContent.trim(), b.title]));
		expect(titles).toEqual({
			"Work Queue": "Add it to your work queue. It is designed and built in the background.",
			"Quick Create": "Start now in a chat. Your agent asks a few questions, shows drawings, then builds.",
		});
	});

	it("closes out the last step once it is filed in the work queue", async () => {
		await open({ params: { page: "create", kind: "app" } });
		await type("Name", "Reading list");
		await clickButton("Next");
		await clickButton("Review");
		expect(shown().textContent).toContain("In a terminal");
		await clickButton("Work Queue");
		const text = shown().textContent;
		expect(text).toContain("Filed in the work queue. Follow it on the board.");
		for (const gone of ["In a terminal", "Open it", "The brief it gets", "Quick Create"]) expect(text).not.toContain(gone);
		expect(text).toContain("What will be made");
	});

	it("keeps the terminal command and both buttons when the agent cannot be reached", async () => {
		const { api } = await open({ params: { page: "create", kind: "app" } });
		api.agent.ask = async () => false;
		await type("Name", "Reading list");
		await clickButton("Next");
		await clickButton("Review");
		await clickButton("Quick Create");
		const text = shown().textContent;
		expect(text).toContain("could not be reached");
		expect(text).toContain("In a terminal");
		expect(text).toContain("npx -y create-helenite@latest");
		expect(text).toContain("Quick Create");
		expect(text).not.toContain("Sent to your agent");
	});

	it("will not go past a step whose fields are wrong, and a deep link to the last step lands on them", async () => {
		const { tab } = await open({ params: { page: "create", kind: "plugin", step: "make" } });
		expect(tab.current.step).toBe("about");
		await clickButton("Next");
		expect(tab.current.step).toBe("about");
		expect(shown().textContent).toContain("Enter a name.");
	});

	it("checks a project and says where it drifts", async () => {
		const files = {
			"Apps/Demo/app.md": "---\nid: demo\n---\n",
			"Apps/Demo/view.css": ".x { color: #ff0000; }\n",
		};
		const { tab } = await open({ params: { page: "check" }, files });
		expect(shown().textContent).toContain("view.css");
		expect(shown().textContent).toMatch(/1 finding/);
		expect(tab.current.page).toBe("check");
	});
});
