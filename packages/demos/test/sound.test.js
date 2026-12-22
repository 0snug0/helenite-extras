// The videos' sound and sync: what sounds when, the same bytes on every run, and where a filmed video is cut.
import { describe, expect, it } from "vitest";
import { CHIME_AFTER_END, RATE, cuesFor, samples, wav } from "../scripts/sound.mjs";
import { afterMarker } from "../scripts/sync.mjs";
import { typeIn } from "../src/frame.js";

const demo = {
	steps: [
		...typeIn({ id: "a", kind: "text", text: "one two" }),
		{ ms: 100, add: [{ id: "b", kind: "system", text: "Found it" }] },
		{ ms: 100 },
	],
};

describe("cuesFor", () => {
	it("ticks while a line is typed, pops when something appears, and chimes on the glint", () => {
		expect(cuesFor(demo, { steps: [2, 3, 4, 5], end: 7 })).toEqual([
			{ type: "tick", at: 2, until: 3 },
			{ type: "pop", at: 4 },
			{ type: "chime", at: 7 + CHIME_AFTER_END },
		]);
	});
});

describe("the track", () => {
	const cues = cuesFor(demo, { steps: [0.2, 0.4, 0.6, 0.8], end: 1.2 });

	it("is as long as asked, fades to silence at both ends and does not clip", () => {
		const data = samples(3, cues);
		expect(data.length).toBe(3 * RATE);
		expect(data[0]).toBe(0);
		expect(Math.abs(data.at(-1))).toBeLessThan(10);
		const peak = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
		expect(peak).toBeGreaterThan(1000);
		expect(peak).toBeLessThan(32767);
	});

	it("is the same on every run, as a WAV file", () => {
		const file = wav(1, cues);
		expect(file.subarray(0, 4).toString()).toBe("RIFF");
		expect(file.length).toBe(44 + 2 * RATE);
		expect(file.equals(wav(1, cues))).toBe(true);
	});
});

describe("afterMarker", () => {
	it("is the first frame after the marker, or -1", () => {
		const white = [255, 255, 255], marker = [254, 1, 253];
		expect(afterMarker([...white, ...marker, ...marker, ...white, ...white])).toBe(3);
		expect(afterMarker([...white, ...white])).toBe(-1);
	});
});
