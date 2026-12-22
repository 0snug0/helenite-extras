// The soundtrack (src/sound.js) follows the picture: keys only while something is typed, a click for each press.
import { describe, expect, it } from "vitest";
import { POINTER, SCHEME_MENU, SWITCHES, WINDOWS } from "../src/scenes.js";
import { cues } from "../src/sound.js";

describe("the sound", () => {
	it("types while text is typed, and clicks when the pointer clicks", () => {
		const typed = Object.values(WINDOWS).flatMap((spec) => spec.typed ?? []);
		const keys = cues().filter((cue) => cue.kind === "key");
		for (const { at } of keys) expect(typed.some((one) => at >= one.at && at <= one.at + one.for)).toBe(true);
		for (const one of typed) expect(keys.some(({ at }) => at >= one.at && at <= one.at + one.for)).toBe(true);
		const clicks = POINTER.flatMap(({ moves }) => moves.filter((move) => move.click).map((move) => move.at)).concat(SCHEME_MENU.from, SCHEME_MENU.picked, SWITCHES).sort((a, b) => a - b);
		expect(cues().filter((cue) => cue.kind === "click").map((cue) => cue.at)).toEqual(clicks);
	});
});
