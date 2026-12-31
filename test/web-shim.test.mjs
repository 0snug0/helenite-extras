// The web shim (create-helenite templates/web) over `data.json`, the read-only note copy of a hosted vault app.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { followLinks, framed, webApi } from "../packages/create-helenite/templates/web/src/web/web.js";
import { stripOf } from "../packages/create-helenite/web-shim/strip.js";
import { joinShim, staleFiles } from "../scripts/web-shim.mjs";
import { load, skip } from "./web-page.mjs";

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

/** A sealed frame's window: an opaque origin, no storage and no history, and a page around it that answers. */
function sealed({ init, answer } = {}) {
	const sent = [];
	const heard = {};
	const parent = { postMessage(m) { sent.push(m); if (m.type === "hello" && init) say({ type: "init", ...init }); if (m.type === "call" && answer) say({ type: "result", id: m.id, ...answer(m) }); } };
	const win = {
		parent, origin: "null", sent, setTimeout, clearTimeout,
		location: { pathname: "/reading/_relay/f/t/", search: "", href: "https://eric.example/reading/_relay/f/t/", host: "eric.example" },
		get localStorage() { throw new Error("SecurityError"); },
		get history() { throw new Error("SecurityError"); },
		document: { title: "Reading", addEventListener(type, cb) { heard[`doc:${type}`] = cb; }, getElementById: () => null },
		addEventListener(type, cb) { heard[type] = cb; },
	};
	const say = (m, source = parent) => heard.message({ source, data: { helenite: 1, ...m } });
	return { win, sent, say, click: (href, more = {}) => {
		let prevented = false;
		heard["doc:click"]({ type: "click", preventDefault() { prevented = true; }, target: { closest: () => ({ getAttribute: () => href, target: "" }) }, ...more });
		return prevented;
	} };
}
const INIT = { base: "https://eric.example/reading/", path: "guides/start/?q=1#two" };
const PAGES = { id: "s", pages: [{ page: "index" }, { page: "guides/start" }] };

test("in a sealed frame the route is the page's, and moves by message", async () => {
	const { win, sent, say } = sealed({ init: INIT });
	const page = await framed(win, "guides/start/");
	assert.deepEqual(sent[0], { helenite: 1, type: "hello", path: "guides/start/", title: "Reading" });
	const { view } = webApi({ win, config: PAGES, base: "/reading/_relay/f/t/", page });
	assert.deepEqual(view.params, { q: "1", page: "guides/start", at: "two" });
	assert.equal(view.url({ page: "guides/start" }), "/reading/guides/start/");
	view.page({ page: "index", tab: "a" });
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "route", path: "?tab=a", replace: false });
	const seen = [];
	const stop = view.onNavigate((r) => seen.push(r));
	say({ type: "navigate", path: "guides/start/" });
	say({ type: "navigate", path: "" }, {}); // not from the page around it
	assert.deepEqual(seen, [{ page: "guides/start" }]);
	stop();
	say({ type: "navigate", path: "" });
	assert.equal(seen.length, 1);
});

test("in a sealed frame store, copy and links go through the page", async () => {
	const { win, sent } = sealed({ init: INIT, answer: (m) => (m.method === "store.get" ? { ok: true, value: { n: 1 } } : m.method === "copy" ? { ok: false, error: { code: "denied", message: "No." } } : { ok: true }) });
	const page = await framed(win, "");
	const a = webApi({ win, config: { ...PAGES, apps: { docs: "docs/" } }, base: "/reading/_relay/f/t/", page });
	assert.deepEqual(await a.store.get("list"), { n: 1 });
	await a.store.set("list", [1]);
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "call", id: 2, method: "store.set", args: ["list", [1]] });
	await assert.rejects(() => a.ui.copy("x"), { code: "denied" });
	a.workspace.openUrl("https://example.com");
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "open", url: "https://example.com" });
	a.workspace.openApp("docs", { params: { page: "start" } });
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "app", path: "docs/start/" });
});

test("openApp goes to an app the page around says is online, and says so when it is not", async () => {
	const { win, sent } = sealed({ init: { ...INIT, apps: { lorebook: "/lorebook/" } } });
	const page = await framed(win, "");
	const { workspace } = webApi({ win, config: { id: "media", pages: [], opens: ["lorebook", "trips"] }, base: "/reading/_relay/f/t/", page });
	assert.equal(await workspace.openApp("lorebook", { params: { page: "story", story: "a/b", none: undefined } }), true);
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "app", path: "/lorebook/?page=story&story=a%2Fb" });
	await workspace.openApp("media", { params: { page: "tv", id: "7" } });
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "load", path: "tv/?id=7" });
	const before = sent.length;
	await assert.rejects(() => workspace.openApp("trips"), { code: "not-online", message: "It is not online at this address." });
	for (const id of ["tasks", "//example.com", "https://example.com", "../x", "constructor"]) await assert.rejects(() => workspace.openApp(id), { code: "denied" });
	assert.equal(sent.length, before);
});

test("openApp with a page around that names no apps, and on a site of its own", async () => {
	const old = sealed({ init: INIT });
	const framedApi = webApi({ win: old.win, config: { id: "media", pages: [], opens: ["lorebook"] }, page: await framed(old.win, "") });
	await assert.rejects(() => framedApi.workspace.openApp("lorebook"), { code: "not-online" });
	const win = fakeWin();
	const went = [];
	win.location.assign = (url) => went.push(url);
	const site = webApi({ win, config: { ...PAGES, apps: { docs: "docs/" } }, base: "/x/" });
	await site.workspace.openApp("docs", { params: { page: "start", at: "one" } });
	assert.deepEqual(went, ["/x/docs/start/?at=one"]);
	await assert.rejects(() => site.workspace.openApp("nothing"), { code: "not-online" });
});

test("a page reported again adds nothing, whatever the order and wherever its page is in the address", async () => {
	const { win, sent } = sealed({ init: { base: "https://eric.example/media/", path: "?page=tv&b=2&a=1" } });
	const { view } = webApi({ win, config: { id: "media", pages: [] }, page: await framed(win, "") });
	const before = sent.length;
	view.page({ a: "1", b: "2", page: "tv" });
	assert.equal(sent.length, before);
	view.page({ a: "1", page: "tv" });
	assert.deepEqual(sent.at(-1), { helenite: 1, type: "route", path: "tv/?a=1", replace: false });
});

test("plain links in a sealed frame open in the page around it", async () => {
	const { win, sent, click } = sealed({ init: INIT });
	followLinks(win, "/reading/_relay/f/t/", PAGES, await framed(win, ""));
	const last = () => { const { helenite, ...m } = sent.at(-1); return m; };
	assert.equal(click("guides/start/#b"), true);
	assert.deepEqual(last(), { type: "load", path: "guides/start/#b" });
	click("/guides/start");
	assert.deepEqual(last(), { type: "load", path: "guides/start" });
	click("guides/start/", { metaKey: true });
	assert.deepEqual(last(), { type: "open", url: "https://eric.example/reading/guides/start/" });
	click("https://example.com/x");
	assert.deepEqual(last(), { type: "open", url: "https://example.com/x" });
	const before = sent.length;
	assert.equal(click("guides/start/", { defaultPrevented: true }), false);
	assert.equal(sent.length, before);
});

test("no page around it: a window of its own, an embedded site, and a frame nobody answers", async () => {
	const own = sealed();
	own.win.parent = own.win;
	assert.equal(await framed(own.win, ""), null);
	assert.equal(await framed({ ...fakeWin(), parent: {}, origin: "https://example.com" }, ""), null);
	assert.equal(await framed(sealed().win, "", { wait: 5 }), null);
});

test("web.js and its copy are what the parts in web-shim/ give", () => {
	assert.deepEqual(staleFiles(), [], "run node scripts/web-shim.mjs");
	assert.throws(() => joinShim((part) => (part === "menu" ? "export function framed() {}" : part === "frame" ? "export function framed() {}" : "")), /both declare framed/);
});

test("the strip is the design system's callout with its action", { skip }, async () => {
	const { JSDOM } = createRequire(new URL("../packages/helenite-docs-app/package.json", import.meta.url))("jsdom");
	const { callout } = await load("export * from './packages/ui/src/callout';");
	const { window } = new JSDOM('<div id="app"></div><div id="ui"></div>');
	const { document } = window;
	const strip = stripOf(window);
	for (const action of [{ text: "Try again" }, undefined]) {
		document.getElementById("ui").replaceChildren();
		const { el } = callout(document.getElementById("ui"), { tone: "warning", live: true, text: "No connection.", action });
		strip.show({ text: "No connection.", action: action && { ...action, run() {} } });
		const mine = document.body.firstElementChild;
		assert.equal(mine.id, "helenite-strip");
		const same = mine.cloneNode(true);
		same.removeAttribute("id");
		assert.ok(same.isEqualNode(el), `${same.outerHTML}\n${el.outerHTML}`);
	}
	strip.show(null);
	assert.equal(document.body.firstElementChild.id, "app");
});
