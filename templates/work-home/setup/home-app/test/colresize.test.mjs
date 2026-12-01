import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_COL, widthsFor } from "../src/lib/colresize.js";

test("column widths: the saved one, else the default, never under the minimum", () => {
	const w = widthsFor(["account", "last", "x:AE", "next"], { account: 420.4, last: 10, next: "bad" }, { account: 300, last: 200, next: 200 }, 150);
	assert.deepEqual(w, { account: 420, last: MIN_COL, "x:AE": 150, next: 200 });
	assert.deepEqual(widthsFor(["a"], null, {}, 100), { a: 100 });
});
