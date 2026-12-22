// The soundtrack (src/sound.js) follows the picture: keys only while something is typed, a click for each press.
import { describe, expect, it } from "vitest";
import { DURATION, POINTER, WINDOWS } from "../src/scenes.js";
import { cues, RATE, soundtrack } from "../src/sound.js";

describe("the sound", () => {
	it("types while text is typed, and clicks when the pointer clicks", () => {
		const typed = Object.values(WINDOWS).flatMap((spec) => spec.typed ?? []);
		const keys = cues().filter((cue) => cue.kind === "key" || cue.kind === "space");
		for (const { at } of keys) expect(typed.some((one) => at >= one.at && at <= one.at + one.for)).toBe(true);
		for (const one of typed) expect(keys.some(({ at }) => at >= one.at && at <= one.at + one.for)).toBe(true);
		const clicks = POINTER.flatMap(({ moves }) => moves.filter((move) => move.click).map((move) => move.at)).sort((a, b) => a - b);
		expect(cues().filter((cue) => cue.kind === "click").map((cue) => cue.at)).toEqual(clicks);
		expect(cues().filter((cue) => cue.kind === "ask")).toHaveLength(1);
		expect(cues().filter((cue) => cue.kind === "done")).toHaveLength(2);
	});

	it("is as long as the video, never clips, is the same every time, and ends in silence", () => {
		const { left, right } = soundtrack();
		expect(left.length).toBe(DURATION * RATE);
		const peak = left.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
		expect(peak).toBeGreaterThan(0.2);
		expect(peak).toBeLessThan(1);
		expect(Math.abs(right.at(-1))).toBeLessThan(0.001);
		// As bytes: comparing 2.3 million numbers one by one takes seconds.
		expect(Buffer.from(soundtrack().left.buffer).equals(Buffer.from(left.buffer))).toBe(true);
	}, 30_000);
});
