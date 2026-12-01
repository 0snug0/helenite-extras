// The app draws icons with the host's Lucide icons only: no emoji in its source or in the built view.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/gu;
const files = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));

function emojiIn(path) {
	const out = [];
	readFileSync(path, "utf8").split("\n").forEach((line, i) => { for (const m of line.matchAll(EMOJI)) out.push(`${path}:${i + 1} U+${m[0].codePointAt(0).toString(16).toUpperCase()}`); });
	return out;
}

test("no emoji in the app's source", () => {
	assert.deepEqual(files(join(here, "src")).filter((p) => /\.(jsx?|css)$/.test(p)).flatMap(emojiIn), []);
});

test("no emoji in the built view.js and view.css", () => {
	const app = join(here, "../../Apps/Home");
	for (const f of ["view.js", "view.css"]) {
		const p = join(app, f);
		if (existsSync(p)) assert.deepEqual(emojiIn(p), [], f);
	}
});
