// Where a link goes and what a heading's id is: plain functions shared by the renderer (nav.js) and the build's index
// (vite.docs-index.mjs), so both agree. An .mjs file, so the build's config can import it in any project.

/** A heading's id from its text ("Fold a callout" -> "fold-a-callout"). The build's index and the renderer both use it. */
export const slugOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** A path after docs.json's `redirects` (a moved page), followed a few steps at most. */
export function redirected(site, path) {
	let to = path;
	for (let i = 0; i < 5 && site.redirects?.[to]; i++) to = site.redirects[to];
	return to;
}

/**
 * Where a link in a page goes: `{ kind: "page", page, at? }` for a page of the docs (`at` is the heading's id, from
 * `#heading`; a bare `#heading` is the page it is on), `{ kind: "app", id }` for `helenite://app/<id>`,
 * `{ kind: "url", url }` for the web, or null. A moved page (docs.json's `redirects`) gives the page it moved to.
 */
export function linkTarget(href, from, site) {
	if (!href) return null;
	const hash = href.includes("#") ? slugOf(decodeURIComponent(href.slice(href.indexOf("#") + 1))) : "";
	const withAt = (page) => (hash ? { kind: "page", page, at: hash } : { kind: "page", page });
	if (href.startsWith("#")) return withAt(from);
	const app = /^helenite:\/\/app\/([a-z][a-z0-9-]*)/.exec(href);
	if (app) return { kind: "app", id: app[1] };
	if (/^(?:https?:|mailto:)/i.test(href)) return { kind: "url", url: href };
	if (/^[a-z]+:/i.test(href)) return null;
	const clean = href.split(/[?#]/)[0].replace(/\.mdx?$/, "");
	let path;
	if (clean.startsWith("/")) path = clean.slice(1);
	else {
		const parts = from.split("/").slice(0, -1);
		for (const seg of clean.split("/")) {
			if (seg === "..") parts.pop();
			else if (seg && seg !== ".") parts.push(seg);
		}
		path = parts.join("/");
	}
	path = redirected(site, path.replace(/\/+$/, ""));
	const known = new Set(site.pages.map((p) => p.path));
	if (!known.has(path) && known.has(`${path}/index`)) path = `${path}/index`;
	return withAt(path);
}
