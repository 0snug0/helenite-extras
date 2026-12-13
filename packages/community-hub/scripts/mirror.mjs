// Copies the screenshots index.json links to into the site, and points the entries at the copies: the app may only load
// images from the site's own origin. Only PNG, JPEG, GIF and WebP (told by their first bytes, never SVG) up to 2 MB are
// kept; a link that cannot be copied stays as it was.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HUB } from "../src/data.js";

const MAX = 2 * 1024 * 1024;
const PER_ENTRY = 8;

export function imageType(bytes) {
	const at = (from, to) => String.fromCharCode(...bytes.slice(from, to));
	if (at(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
	if (at(0, 4) === "GIF8") return "gif";
	if (at(0, 4) === "RIFF" && at(8, 12) === "WEBP") return "webp";
	return null;
}

/** The body, or null past MAX: read in pieces, so a huge file is not held first. */
async function capped(res) {
	const parts = [];
	let size = 0;
	for await (const part of res.body) {
		size += part.length;
		if (size > MAX) return null;
		parts.push(part);
	}
	return Buffer.concat(parts);
}

export async function mirrorScreenshots(index, out, { fetch = globalThis.fetch, warn = console.warn } = {}) {
	for (const entry of index.entries) {
		if (!entry.screenshots?.length || !/^[a-z0-9][a-z0-9-]*$/.test(entry.id)) continue;
		const urls = [];
		for (const [i, url] of entry.screenshots.slice(0, PER_ENTRY).entries()) {
			try {
				const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
				const bytes = res.ok && String(res.url || url).startsWith("https://") ? await capped(res) : null;
				const type = bytes && imageType(bytes);
				if (!type) throw new Error("not an image of at most 2 MB over https");
				mkdirSync(join(out, "screenshots", entry.id), { recursive: true });
				writeFileSync(join(out, "screenshots", entry.id, `${i + 1}.${type}`), bytes);
				urls.push(`${HUB}screenshots/${entry.id}/${i + 1}.${type}`);
			} catch (e) {
				warn(`screenshot of ${entry.id} not copied: ${url}: ${e.message}`);
				urls.push(url);
			}
		}
		// The originals stay: an edit of the listing must not submit the site's copies.
		entry.screenshotSources = entry.screenshots;
		entry.screenshots = urls;
	}
	return index;
}
