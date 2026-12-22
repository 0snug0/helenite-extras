// The intro video's plan (src/scenes.js) holds together: the scenes fill the 48 seconds, the words are the planned
// ones and short enough, and every step, typed text and pointer move is in its window's time.
import { describe, expect, it } from "vitest";
import { frameAt } from "@helenite/demos/frame";
import { DURATION, POINTER, POSTER_AT, SCENES, WINDOWS } from "../src/scenes.js";

describe("the intro video", () => {
	it("has six scenes, one after the other, from the first second to the last", () => {
		expect(SCENES.map((s) => [s.start, s.end])).toEqual([[0, 4], [4, 12], [12, 18], [18, 28], [28, 44], [44, DURATION]]);
		expect(DURATION).toBe(48);
	});

	it("says what was planned, in two lines at most", () => {
		for (const scene of SCENES) expect(scene.lines.length, scene.id).toBeLessThanOrEqual(2);
		expect(SCENES.map((s) => s.lines.join(" "))).toEqual([
			"Work with your harness, not around it",
			"Describe a small app. Open it in a tab.",
			"Your work is in one window. Your agent is in another.",
			"Start a session from what you are looking at",
			"Turn an idea into a ticket. Pick a design, and it gets built.",
			"Claude Code, Codex and other coding agents, in the place where you plan, write and build.",
		]);
	});

	it("steps each window forward in time, and types only text that is on screen", () => {
		for (const [name, spec] of Object.entries(WINDOWS)) {
			const times = spec.steps.map((step) => step.at);
			expect(times, name).toEqual([...times].sort((a, b) => a - b));
			expect(times.at(-1), name).toBeLessThan(DURATION);
			for (const { id, at, for: seconds } of spec.typed ?? []) {
				const shown = spec.steps.findLastIndex((step) => step.at <= at);
				expect(frameAt(spec, shown).items.map((item) => item.id), name).toContain(id);
				const next = spec.steps[shown + 1]?.at ?? DURATION;
				expect(at + seconds, name).toBeLessThanOrEqual(next);
			}
		}
	});

	it("moves the pointer within its time, and takes the poster from the session scene", () => {
		for (const { window: name, from, moves, until } of POINTER) {
			expect(WINDOWS[name]).toBeDefined();
			for (const { at } of moves) expect(at > from && at < until).toBe(true);
		}
		const session = SCENES.find((s) => s.id === "session");
		expect(POSTER_AT > session.start && POSTER_AT < session.end).toBe(true);
	});
});
