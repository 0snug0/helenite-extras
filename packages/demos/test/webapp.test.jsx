// The webapp demo: what its steps leave on the window, and that only the tab takes the accent, never the browser frame.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.webapp;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the webapp demo", () => {
	it("is about 18 s and ends on the tab beside the browser, after the web build", () => {
		expect(durationOf(demo)).toBeGreaterThan(17_000);
		expect(durationOf(demo)).toBeLessThan(20_000);
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.accent).toBe("teal");
		expect(end.caption).toBe("Build it here, put it on the web");
		expect(end.items.map((item) => item.kind)).toEqual(["site", "system", "browser"]);
	});

	it("shows the schedule page in the tab, then goes home", () => {
		const titles = demo.steps.map((_, i) => frameAt(demo, i).items.find((item) => item.kind === "site")?.page.title).filter(Boolean);
		expect(titles).toContain("Schedule");
		expect(titles.at(-1)).toBe("Saturday Seed Swap");
	});

	it("turns the tab teal and leaves the window and the browser frame alone", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="webapp" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		expect([...root.querySelectorAll("[data-accent]")].map((node) => node.dataset.item)).toEqual(["site"]);
		expect(root.querySelector(".product-demo-browser [data-accent], .product-demo-browser .mod-cta")).toBeNull();
		expect(root.querySelector(".product-demo-site .mod-cta").textContent).toBe("Schedule");
	});

	it("shows only the browser frame below 480px", () => {
		const css = readFileSync(join(import.meta.dirname, "../src/demos-web.css"), "utf8");
		expect(css.slice(css.indexOf("@container"))).toMatch(/> \.product-demo-site \{ display: none; \}/);
	});
});
