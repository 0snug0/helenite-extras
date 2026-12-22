// The web and iPhone video: a concept, said on the title card and on every caption of the ticket from the phone.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.mobile;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

const until = (caption) => demo.steps.slice(0, demo.steps.findIndex((step) => step.caption === caption)).reduce((sum, step) => sum + step.ms, 0);

describe("the mobile demo", () => {
	it("says Concept on its title card and from the ticket on the phone to the end", () => {
		expect(demo.title).toBe("One app, two screens");
		expect(demo.subtitle).toContain("Concept");
		const from = demo.steps.findIndex((step) => step.set?.phone?.button === "New ticket");
		demo.steps.forEach((_, i) => expect(frameAt(demo, i).caption.startsWith("Concept:")).toBe(i >= from));
		expect(durationOf(demo)).toBeGreaterThanOrEqual(20_500);
	});

	it("shows the same list in the browser and on the phone, then the ticket button", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="mobile" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(until("Concept: say what to change")); });
		const ticked = (id) => [...root.querySelectorAll(`[data-item="${id}"] input[type="checkbox"]`)].map((box) => box.checked);
		expect(ticked("web")).toEqual([true, true, true]);
		expect(ticked("phone")).toEqual([true, true, true]);
		expect(root.querySelector(".product-demo-phone button").textContent).toBe("New ticket");
	});

	it("ends with the ticket being worked on in the queue", () => {
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.items.find((item) => item.id === "boxes")).toMatchObject({ kind: "ticket", lane: "doing" });
		expect(end.items.some((item) => item.kind === "phone")).toBe(false);
	});
});
