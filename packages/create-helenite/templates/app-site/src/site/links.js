// Where a link in the site goes, and which page a route names. Plain functions, no DOM, so they are tested on their own.

/** A page's name from a path: "/" and "" are "index", "/pricing/" is "pricing". */
export const pageOfPath = (path) => path.split(/[?#]/)[0].replace(/\.mdx?$/, "").replace(/^\/+|\/+$/g, "").replace(/\/index$/, "") || "index";

/** The site-relative address of a page: "index" is "/", "pricing" is "/pricing/". */
export const pathOfPage = (page) => (page === "index" ? "/" : `/${page.replace(/\/index$/, "")}/`);

/**
 * Where a link goes: `{ kind: "page", page }` for a page of the site, `{ kind: "app", id }` for `helenite://app/<id>`,
 * `{ kind: "url", url }` for the web, `{ kind: "anchor" }` for `#...`, or null.
 */
export function linkTarget(href) {
	if (!href) return null;
	if (href.startsWith("#")) return { kind: "anchor" };
	const app = /^helenite:\/\/app\/([a-z][a-z0-9-]*)/.exec(href);
	if (app) return { kind: "app", id: app[1] };
	if (/^(?:https?:|mailto:)/i.test(href)) return { kind: "url", url: href };
	if (/^[a-z]+:/i.test(href)) return null;
	return { kind: "page", page: pageOfPath(href) };
}

/** The page a route shows: `{ page }` names it, no page is the first. `unknown` when it names one site.json lacks. */
export function resolvePage(route, pages) {
	const name = typeof route.page === "string" && route.page ? pageOfPath(route.page) : "";
	if (!name) return { page: pages[0] ?? null, unknown: false };
	const page = pages.find((p) => p.page === name) ?? null;
	return { page, unknown: !page };
}
