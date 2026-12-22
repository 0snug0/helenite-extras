// @vitest-environment node
// The accent step's CSS: everything the theme derives from the accent on `body` is declared again on the demo's window
// (or it would keep the theme's colour).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { webStyles } from "../../create-helenite/assets.mjs";

const css = readFileSync(new URL("../src/demos.css", import.meta.url), "utf8");
const vars = (text) => [...text.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]);

describe("the accent step", () => {
	it("declares again every variable derived from the accent", () => {
		const declared = new Map();
		for (const [, block] of webStyles().matchAll(/^\s*body\s*\{(.*?)^\}/gms)) {
			for (const [, name, value] of block.matchAll(/(--[\w-]+):\s*((?:'[^']*'|[^;{}])*);/g)) declared.set(name, [...(declared.get(name) ?? []), ...vars(value)]);
		}
		const derived = new Set(["--accent-h", "--accent-s", "--accent-l"]);
		for (let size = 0; size !== derived.size; ) {
			size = derived.size;
			for (const [name, used] of declared) if (used.some((v) => derived.has(v))) derived.add(name);
		}
		expect(derived.size).toBeGreaterThan(20);
		const missing = [...derived].filter((name) => !name.startsWith("--accent-") && !css.includes(`\t${name}:`));
		expect(missing).toEqual([]);
	});
});
