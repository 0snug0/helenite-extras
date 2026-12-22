// The intro video's plan (src/scenes.js) holds together: the scenes fill the 46 seconds, the words are the planned
// ones and short enough, and every step, typed text and pointer move is in its window's time.
import { describe, expect, it } from "vitest";
import { frameAt } from "@helenite/demos/frame";
import { BPM, DURATION, POINTER, POSTER_AT, SCENES, SCHEME_MENU, SLATE_ON, SWITCHES, WINDOWS } from "../src/scenes.js";
import { THEMES } from "../src/themes.js";

describe("the intro video", () => {
	it("has eight scenes, one after the other, from the first second to the last", () => {
		SCENES.forEach((scene, n) => expect(scene.start).toBe(n ? SCENES[n - 1].end : 0));
		expect(SCENES).toHaveLength(8);
		expect(SCENES.at(-1).end).toBe(DURATION);
		expect(DURATION).toBe(54);
	});

	it("starts every scene on a bar of the music", () => {
		for (const { start } of SCENES) expect((start * BPM) / 60 / 4).toBeCloseTo(Math.round((start * BPM) / 60 / 4), 6);
	});

	it("says what was planned, in two lines at most", () => {
		for (const scene of SCENES) expect(scene.lines.length, scene.id).toBeLessThanOrEqual(2);
		expect(SCENES.map((s) => s.lines.join(" "))).toEqual([
			"Work with your harness, not around it",
			"Describe a small app. Open it in a tab.",
			"Start a session from what you are looking at",
			"Turn an idea into a ticket. Pick a design, and it gets built.",
			"It follows your theme, light or dark.",
			"Or ask for a theme of your own.",
			"Make it yours.",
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

	it("goes light, then to the theme asked for, then rolls through the rest, and ends on the logo", () => {
		const values = WINDOWS.scheme.steps.map((_, n) => frameAt(WINDOWS.scheme, n).items[0].value);
		expect(values).toEqual(["dark", "light"]);
		expect(SCHEME_MENU.picked < SLATE_ON && SLATE_ON < SWITCHES[0]).toBe(true);
		expect(THEMES[0].name).toBe("Slate");
		const pick = SCENES.find((s) => s.id === "pick");
		expect(SWITCHES).toHaveLength(THEMES.length - 1);
		for (const at of SWITCHES) expect(at > pick.start && at < pick.end).toBe(true);
		const gaps = SWITCHES.slice(1).map((at, n) => at - SWITCHES[n]);
		gaps.slice(1).forEach((gap, n) => expect(gap).toBeLessThanOrEqual(gaps[n] + 1e-9));
		expect(SCENES.at(-1).logo).toBe(true);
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
