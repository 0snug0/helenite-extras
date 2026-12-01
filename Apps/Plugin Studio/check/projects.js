// Which folders of the open vault the Check page offers, from the paths it may list. No DOM, so the tests run it in Node.
import { kindOf } from "./index.js";

/** Where projects are looked for: in the vault, and under extras/ (the Helenite app's repository holds this one there). */
export const ROOTS = ["", "extras/"].flatMap((base) => ["Apps", "Projects", "catalog/plugins", "templates"].map((dir) => `${base}${dir}`));

/** A folder holding one project, and the file that says it is one. */
const MARKERS = [
	/^((?:extras\/)?Apps\/[^/]+)\/app\.md$/,
	/^((?:extras\/)?Projects\/[^/]+)\/(?:app\.md|manifest\.json)$/,
	/^((?:extras\/)?catalog\/plugins\/[^/]+)\/manifest\.json$/,
	/^((?:extras\/)?templates\/[^/]+\/Apps\/[^/]+)\/app\.md$/,
];
/** A template's own folder: an app in it makes the whole template a project too (kind `code`). */
const TEMPLATE = /^((?:extras\/)?templates\/[^/]+)\/Apps\/[^/]+\/app\.md$/;

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";

/** The paths inside `folder`, relative to it. */
export const inside = (paths, folder) => paths.filter((p) => p.startsWith(`${folder}/`)).map((p) => p.slice(folder.length + 1));

/**
 * `[{ folder, name, kind, slug }]`, sorted by folder. The slug is the page's `project` param: a deep link may not hold
 * spaces, and only ever picks one of these.
 */
export function projects(paths) {
	const folders = new Set();
	for (const path of paths) {
		for (const marker of [...MARKERS, TEMPLATE]) {
			const folder = marker.exec(path)?.[1];
			if (folder) folders.add(folder);
		}
	}
	const taken = new Set();
	return [...folders].sort().map((folder) => {
		let id = slug(folder);
		while (taken.has(id)) id += "-2";
		taken.add(id);
		return { folder, name: folder.split("/").at(-1), kind: kindOf(inside(paths, folder)), slug: id };
	});
}

/**
 * The glob that lists a folder's files. A name may hold characters a glob reads as its own (`My (old) app`): then the
 * nearest folder above without any is listed, and `inside` narrows it.
 */
export function listGlob(folder) {
	const parts = folder.split("/");
	const plain = parts.findIndex((p) => /[*?[\]{}()!+@|\\]/.test(p));
	return `${(plain < 0 ? parts : parts.slice(0, plain)).join("/") || "."}/**`.replace(/^\.\//, "");
}
