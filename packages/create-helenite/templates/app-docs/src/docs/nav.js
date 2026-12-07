// The docs' navigation as plain functions over `docs:site` (navigation, pages): which page a route names, the contents
// list of a tab, the page before and after, and where a link inside a page goes. No DOM, so it is tested on its own.

/** The page a route shows: `{ page }` is a docs.json path; the old `{ page: group, feature }` form maps to `group/feature`. */
export function resolvePage(route, site) {
	const byPath = new Map(site.pages.map((p) => [p.path, p]));
	const tabFirst = (id) => {
		const tab = site.navigation.tabs.find((t) => t.id === id);
		const first = tab?.groups.flatMap((g) => g.entries).find((e) => e.page && byPath.has(e.page));
		return first ? byPath.get(first.page) : null;
	};
	const page = typeof route.page === "string" ? route.page.replace(/^\/+|\/+$/g, "") : "";
	if (!page) return { page: site.pages[0] ?? null, unknown: false };
	if (route.feature) {
		const p = byPath.get(`${page}/${route.feature}`);
		return p ? { page: p, unknown: false } : { page: null, unknown: true };
	}
	const found = byPath.get(page) ?? byPath.get(`${page}/index`) ?? tabFirst(page);
	return found ? { page: found, unknown: false } : { page: null, unknown: true };
}

/** The tab a page sits in (the first tab that lists it). */
export const tabOf = (site, path) => site.navigation.tabs.find((t) => t.groups.some((g) => g.entries.some((e) => e.page === path))) ?? site.navigation.tabs[0] ?? null;

/**
 * A tab's contents for `ui.toc`: its pages, and, when it has more than one group, each group as a level-1 entry with
 * its pages one level under it. Nested group headings keep their level. A heading's id is `@<first page under it>`.
 */
export function tocItems(site, tab) {
	if (!tab) return [];
	const titles = new Map(site.pages.map((p) => [p.path, p.title]));
	const several = tab.groups.length > 1;
	const items = [];
	tab.groups.forEach((g, gi) => {
		const shift = several ? 1 : 0;
		const firstPage = g.entries.find((e) => e.page && titles.has(e.page))?.page;
		if (several && firstPage) items.push({ id: `@${firstPage}`, text: g.title || `Group ${gi + 1}`, level: 1 });
		g.entries.forEach((e, i) => {
			if (e.page && titles.has(e.page)) items.push({ id: e.page, text: titles.get(e.page), level: e.level + shift });
			else if (e.heading !== undefined) {
				const under = g.entries.slice(i + 1).find((x) => x.page && titles.has(x.page))?.page;
				if (under) items.push({ id: `@${under}#${i}`, text: e.heading, level: e.level + shift });
			}
		});
	});
	return items;
}

/** The page a contents entry opens: a page id is itself; a heading opens the first page under it. */
export const pageOfItem = (id) => (id.startsWith("@") ? id.slice(1).replace(/#\d+$/, "") : id);

/** The pages before and after one, in docs.json order across tabs. */
export function neighbours(site, path) {
	const i = site.pages.findIndex((p) => p.path === path);
	return { previous: i > 0 ? site.pages[i - 1] : null, next: i >= 0 && i < site.pages.length - 1 ? site.pages[i + 1] : null };
}

/**
 * Where a link in a page goes: `{ kind: "page", page }` for another page of the docs, `{ kind: "app", id }` for
 * `helenite://app/<id>`, `{ kind: "url", url }` for the web, `{ kind: "anchor" }` for `#...`, or null.
 */
export function linkTarget(href, from, site) {
	if (!href) return null;
	if (href.startsWith("#")) return { kind: "anchor" };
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
	path = path.replace(/\/+$/, "");
	const known = new Set(site.pages.map((p) => p.path));
	if (!known.has(path) && known.has(`${path}/index`)) path = `${path}/index`;
	return { kind: "page", page: path };
}
