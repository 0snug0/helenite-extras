// The web shim (create-helenite templates/web) over `data.json`, the read-only note copy of a hosted vault app.
import assert from "node:assert/strict";
import { test } from "node:test";
import { webApi } from "../packages/create-helenite/templates/web/src/web/web.js";

const note = (path, frontmatter = {}, text = `# ${path}\n`) => ({ path, text, frontmatter, mtime: 1000, version: "0123456789abcdef" });
const DATA = { version: 1, notes: [note("Books/b.md", { status: "done" }), note("Books/a.md", { status: "reading" }), note("Books/old/c.md", { status: "done" }), note("Films/d.md")] };

/** A window over one address whose data.json answers with `body` (undefined: there is none). */
function fakeWin(body, { path = "/", json = true } = {}) {
	const asked = [];
	return {
		asked,
		location: { pathname: path, search: "" },
		document: {},
		localStorage: {},
		history: {},
		addEventListener() {},
		fetch: async (url) => {
			asked.push(url);
			return { ok: body !== undefined, json: async () => { if (!json) throw new SyntaxError("<html>"); return body; } };
		},
	};
}
const api = (body, opts) => webApi({ win: fakeWin(body, opts), config: { id: "books", pages: [] } });

test("vault.list and notes.query answer from data.json", async () => {
	const { vault, notes } = api(DATA);
	assert.deepEqual(await vault.list("Books/*.md"), ["Books/a.md", "Books/b.md"]);
	assert.deepEqual(await vault.list("Books/**/*.md"), ["Books/a.md", "Books/b.md", "Books/old/c.md"]);
	assert.deepEqual(await vault.list("{Films,Nowhere}/**"), ["Films/d.md"]);
	assert.equal((await notes.query()).length, 4);
	assert.deepEqual(await notes.query({ from: "Books/**", where: { status: "reading" } }), [{ path: "Books/a.md", basename: "a", frontmatter: { status: "reading" }, mtime: 1000 }]);
});

test("vault.read gives the text, and the version when asked", async () => {
	const { vault } = api(DATA);
	for (const path of ["./Books/a.md", "Books/old/../a.md", "Books\\a.md"]) assert.equal(await vault.read(path), "# Books/a.md\n");
	await assert.rejects(() => vault.readBytes("Books/a.md"), { code: "unavailable" });
	assert.deepEqual(await vault.read("Books/a.md", { version: true }), { text: "# Books/a.md\n", version: "0123456789abcdef" });
	assert.deepEqual(await vault.read("Private/x.md", { version: true }), { text: null, version: null });
	await assert.rejects(() => vault.read("Private/x.md"), /not in this published copy/);
});

test("writes reject as read-only", async () => {
	const { vault, notes } = api(DATA);
	for (const write of [() => vault.write("Books/a.md", "x"), () => vault.writeBytes("Books/a.md", new Uint8Array()), () => notes.update("Books/a.md", {})]) await assert.rejects(write, /read-only/);
});

test("without data.json, or with a fallback page in its place, there are no notes", async () => {
	for (const [body, opts] of [[undefined, {}], [{}, { json: false }], [{ version: 1 }, {}]]) {
		const { vault, notes } = api(body, opts);
		assert.deepEqual(await vault.list("**"), []);
		assert.deepEqual(await notes.query(), []);
		await assert.rejects(() => vault.read("Books/a.md"), /no notes on the web/);
		await assert.rejects(() => notes.update("Books/a.md", {}), /no notes on the web/);
	}
});

test("data.json is fetched once, from the site's root, and only when notes are read", async () => {
	const win = fakeWin(DATA);
	const a = webApi({ win, config: { id: "books", pages: [] }, base: "/x/" });
	assert.deepEqual(win.asked, []);
	await a.vault.list("**");
	await a.notes.query();
	assert.deepEqual(win.asked, ["/x/data.json"]);
});

test("a vault app's address carries no page at its root", () => {
	assert.deepEqual(api(DATA).view.params, {});
	assert.deepEqual(api(DATA, { path: "/shelf/" }).view.params, { page: "shelf" });
	assert.deepEqual(api(DATA, { path: "/%ZZ" }).view.params, { page: "%ZZ" });
	assert.deepEqual(webApi({ win: fakeWin(), config: { id: "s", pages: [{ page: "index" }] } }).view.params, { page: "index" });
});

test("settings come from the config; net and secrets are refused", async () => {
	const a = webApi({ win: fakeWin(), config: { id: "books", pages: [], settings: { folder: "Books" } } });
	assert.equal(a.settings.folder, "Books");
	await assert.rejects(() => a.net.fetch("https://example.com"), /not available/);
	assert.deepEqual(await a.secrets.status(), {});
});
