// The website: the route stays in the query string, the registry's files are read beside the page, and the build copies
// screenshots into the site.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HUB } from "../src/data.js";
import { hubApi } from "../src/web/web.js";
import { imageType, mirrorScreenshots } from "../scripts/mirror.mjs";

describe("web api", () => {
	it("keeps the route in the query string", () => {
		window.history.replaceState(null, "", "/hub/");
		const api = hubApi({ base: "/hub/" });
		api.view.page({ page: "entry", id: "media" });
		expect(window.location.pathname + window.location.search).toBe("/hub/?page=entry&id=media");
		expect(hubApi({ base: "/hub/" }).view.params).toEqual({ page: "entry", id: "media" });
	});

	it("reads the registry's addresses from wherever the site is served", async () => {
		const asked = [];
		const win = { ...window, location: window.location, document, fetch: async (url) => { asked.push(url); return new Response('{"a":1}'); } };
		const res = await hubApi({ win, base: "/preview/" }).net.fetch({ url: `${HUB}index.json` });
		expect(asked).toEqual(["/preview/index.json"]);
		expect(res.json).toEqual({ a: 1 });
	});
});

describe("screenshot mirror", () => {
	const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

	it("tells images by their bytes", () => {
		expect(imageType(png)).toBe("png");
		expect(imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
	});

	it("copies images into the site and leaves the rest as they were", async () => {
		const out = mkdtempSync(join(tmpdir(), "hub-mirror-"));
		const index = { entries: [{ id: "media", screenshots: ["https://a.example/1.png", "https://a.example/2.svg"] }] };
		const fetch = async (url) => new Response(url.endsWith(".png") ? png : "<svg/>");
		await mirrorScreenshots(index, out, { fetch, warn: () => {} });
		expect(index.entries[0].screenshots).toEqual([`${HUB}screenshots/media/1.png`, "https://a.example/2.svg"]);
		// Editing a listing starts from the author's links, not the site's copies.
		expect(index.entries[0].screenshotSources).toEqual(["https://a.example/1.png", "https://a.example/2.svg"]);
		expect(new Uint8Array(readFileSync(join(out, "screenshots/media/1.png")))).toEqual(png);
		rmSync(out, { recursive: true, force: true });
	});
});
