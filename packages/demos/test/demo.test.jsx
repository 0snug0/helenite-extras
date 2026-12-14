// <Demo> mounted in happy-dom: what it draws, step order and the loop on the page, the play/pause button, holds for an
// off-screen demo and a hidden tab, reduced motion, and a name that is no demo.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMOS, DEMO_NAMES, Demo, durationOf, frameAt } from "../src/index.js";

let root;
let observers;
let reduced;
let visibility;

beforeEach(() => {
	vi.useFakeTimers();
	observers = [];
	reduced = false;
	visibility = "visible";
	vi.stubGlobal("IntersectionObserver", class {
		constructor(callback) { this.callback = callback; this.observed = []; observers.push(this); }
		observe(el) { this.observed.push(el); }
		disconnect() { this.observed = []; }
	});
	vi.stubGlobal("matchMedia", (query) => ({ matches: reduced && query.includes("prefers-reduced-motion"), media: query }));
	Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
	root = document.createElement("div");
	document.body.appendChild(root);
});
afterEach(() => {
	act(() => render(null, root));
	root.remove();
	delete document.visibilityState;
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

const show = (props) => act(() => render(<Demo {...props} />, root));
const pass = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const figure = () => root.querySelector(".product-demo");
const step = () => Number(figure().dataset.step);
const caption = () => root.querySelector(".product-demo-caption").textContent;
const control = () => root.querySelector(".product-demo-foot button");
const intersect = (isIntersecting) => act(() => observers.at(-1).callback([{ isIntersecting }]));
const setVisibility = (state) => act(() => { visibility = state; document.dispatchEvent(new Event("visibilitychange")); });

describe("<Demo>", () => {
	it.each(DEMO_NAMES)("draws %s from design-system parts, with nothing to load", (name) => {
		show({ name });
		const demo = DEMOS[name];
		expect(figure().getAttribute("aria-label")).toBe(demo.label);
		expect(root.querySelector(".product-demo-rail-title").textContent).toBe(demo.rail.title);
		expect(caption()).toBe(frameAt(demo, 0).caption);
		pass(durationOf(demo) - demo.steps.at(-1).ms);
		expect(step()).toBe(demo.steps.length - 1);
		expect(root.querySelector(".product-demo-body [class*='hel-']")).not.toBeNull();
		expect(root.querySelectorAll("img, video, canvas, iframe")).toHaveLength(0);
		// The window is a picture of the app: nothing in it takes the keyboard or is read out.
		const win = root.querySelector(".product-demo-win");
		expect(win.getAttribute("aria-hidden")).toBe("true");
		expect(win.hasAttribute("inert")).toBe(true);
	});

	it("plays the steps in order, then loops", () => {
		show({ name: "agent" });
		const { steps } = DEMOS.agent;
		const seen = [step()];
		for (const s of steps) {
			pass(s.ms);
			seen.push(step());
		}
		expect(seen).toEqual([...steps.map((_, i) => i), 0]);
		expect(caption()).toBe(frameAt(DEMOS.agent, 0).caption);
		expect(figure().dataset.state).toBe("playing");
	});

	it("shows what each step adds: the question, then the answer in its place", () => {
		show({ name: "agent" });
		const { steps } = DEMOS.agent;
		const ask = steps.findIndex((s) => s.add?.some((item) => item.kind === "question"));
		pass(steps.slice(0, ask).reduce((sum, s) => sum + s.ms, 0));
		expect(step()).toBe(ask);
		const card = root.querySelector(".hel-card.is-attention");
		expect(card.textContent).toContain("Which view first?");
		expect([...card.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["List", "Board"]);
		expect(card.classList.contains("product-demo-in")).toBe(true);
		expect(caption()).toBe("Agent asks, you pick");
		pass(steps[ask].ms);
		expect(root.querySelector(".hel-card.is-attention")).toBeNull();
		expect([...root.querySelectorAll(".hel-chat-message.is-end")].at(-1).textContent).toBe("List");
	});

	it("moves a ticket across the queue's lanes", () => {
		show({ name: "queue" });
		const lane = () => root.querySelector('.hel-board-card[data-id="reading"]')?.closest(".hel-board-lane").dataset.lane;
		expect(lane()).toBeUndefined();
		const seen = [];
		for (const s of DEMOS.queue.steps.slice(0, -1)) {
			pass(s.ms);
			seen.push(lane());
		}
		expect(seen).toEqual(["next", "doing", "doing", "doing", "done"]);
	});

	it("draws the queue as a list grouped by lane where a board has no room", () => {
		const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(360);
		show({ name: "queue" });
		const lane = () => root.querySelector('[data-ticket="reading"]')?.closest(".hel-list-group").dataset.lane;
		const seen = [];
		for (const s of DEMOS.queue.steps.slice(0, -1)) {
			pass(s.ms);
			seen.push(lane());
		}
		expect(seen).toEqual(["next", "doing", "doing", "doing", "done"]);
		expect(root.querySelector(".hel-board")).toBeNull();
		expect(root.querySelector('[data-ticket="reading"]').textContent).toContain("Merged");
		width.mockRestore();
	});

	it("draws a paused queue again when a resize takes it from a board to a list", () => {
		let resized = null;
		vi.stubGlobal("ResizeObserver", class {
			constructor(callback) { resized = callback; }
			observe() {}
			disconnect() {}
		});
		reduced = true;
		show({ name: "queue" });
		expect(root.querySelector(".hel-board")).not.toBeNull();
		const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(360);
		act(() => resized());
		expect(root.querySelector(".hel-board")).toBeNull();
		expect(root.querySelectorAll(".hel-list-group")).toHaveLength(3);
		width.mockReturnValue(600);
		act(() => resized());
		expect(root.querySelector(".hel-board")).not.toBeNull();
		width.mockRestore();
	});

	it("has an icon-only pause button with a tooltip, which stops and starts it", () => {
		show({ name: "write" });
		expect(control().getAttribute("aria-label")).toBe("Pause demo");
		expect(control().classList.contains("clickable-icon")).toBe(true);
		expect(control().textContent).toBe("");
		expect(control().querySelector("[data-icon]").dataset.icon).toBe("pause");
		pass(DEMOS.write.steps[0].ms);
		expect(step()).toBe(1);
		control().focus();
		act(() => control().click());
		expect(control().getAttribute("aria-label")).toBe("Play demo");
		expect(control().querySelector("[data-icon]").dataset.icon).toBe("play");
		expect(document.activeElement).toBe(control());
		expect(figure().dataset.state).toBe("stopped");
		pass(20000);
		expect(step()).toBe(1);
		act(() => control().click());
		expect(control().getAttribute("aria-label")).toBe("Pause demo");
		pass(DEMOS.write.steps[1].ms);
		expect(step()).toBe(2);
	});

	it("waits while it is off screen, and goes on when it is seen again", () => {
		show({ name: "write" });
		expect(observers.at(-1).observed).toEqual([figure()]);
		intersect(false);
		expect(figure().dataset.state).toBe("stopped");
		expect(control().getAttribute("aria-label")).toBe("Pause demo"); // held, not paused by the reader
		pass(20000);
		expect(step()).toBe(0);
		intersect(true);
		expect(figure().dataset.state).toBe("playing");
		pass(DEMOS.write.steps[0].ms);
		expect(step()).toBe(1);
	});

	it("waits while the tab is hidden", () => {
		show({ name: "write" });
		setVisibility("hidden");
		pass(20000);
		expect(step()).toBe(0);
		expect(figure().dataset.state).toBe("stopped");
		setVisibility("visible");
		pass(DEMOS.write.steps[0].ms);
		expect(step()).toBe(1);
	});

	it("stays paused by the reader when it comes back on screen", () => {
		show({ name: "write" });
		act(() => control().click());
		intersect(false);
		intersect(true);
		pass(20000);
		expect(step()).toBe(0);
		expect(control().getAttribute("aria-label")).toBe("Play demo");
	});

	it.each(DEMO_NAMES)("under reduced motion shows %s finished, paused", (name) => {
		reduced = true;
		show({ name });
		const demo = DEMOS[name];
		const last = demo.steps.length - 1;
		expect(step()).toBe(last);
		expect(caption()).toBe(frameAt(demo, last).caption);
		expect(control().getAttribute("aria-label")).toBe("Play demo");
		expect(root.querySelector(".product-demo-typing")).toBeNull();
		pass(60000);
		expect(step()).toBe(last);
		expect(figure().dataset.state).toBe("stopped");
	});

	it("stops at the end and says so when it does not loop", () => {
		const onEnd = vi.fn();
		show({ name: "build", loop: false, onEnd });
		pass(durationOf(DEMOS.build));
		expect(onEnd).toHaveBeenCalledTimes(1);
		expect(step()).toBe(DEMOS.build.steps.length - 1);
		expect(control().getAttribute("aria-label")).toBe("Play demo");
	});

	it("does not start by itself without autoplay", () => {
		show({ name: "queue", autoplay: false });
		pass(20000);
		expect(step()).toBe(0);
		expect(control().getAttribute("aria-label")).toBe("Play demo");
	});

	it("starts the new demo when the name changes, and stops its timers when removed", () => {
		show({ name: "write" });
		pass(DEMOS.write.steps[0].ms);
		show({ name: "queue" });
		expect(figure().dataset.demo).toBe("queue");
		expect(step()).toBe(0);
		act(() => render(null, root));
		expect(vi.getTimerCount()).toBe(0);
		expect(observers.every((o) => o.observed.length === 0)).toBe(true);
	});

	it("says so for a name that is no demo", () => {
		show({ name: "constructor" });
		expect(figure()).toBeNull();
		expect(root.querySelector(".hel-empty").textContent).toBe('There is no demo named "constructor".');
	});
});
