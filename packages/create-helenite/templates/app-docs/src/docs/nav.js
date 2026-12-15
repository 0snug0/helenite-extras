// The docs' navigation as plain functions over `docs:site` (navigation, pages): which page a route names, the contents
// list of a tab, the page before and after, and where a link inside a page goes. No DOM, so it is tested on its own.
import { linkTarget, redirected, slugOf } from "./links.mjs";

export { linkTarget, redirected, slugOf };

/** The page a route shows: `{ page }` is a docs.json path; the old `{ page: group, feature }` form maps to `group/feature`. */
export function resolvePage(route, site) {
	const byPath = new Map(site.pages.map((p) => [p.path, p]));
	const tabFirst = (id) => {
		const tab = site.navigation.tabs.find((t) => t.id === id);
		const first = tab?.groups.flatMap((g) => g.entries).find((e) => e.page && byPath.has(e.page));
		return first ? byPath.get(first.page) : null;
	};
	const page = redirected(site, typeof route.page === "string" ? route.page.replace(/^\/+|\/+$/g, "") : "");
	if (!page) return { page: site.pages[0] ?? null, unknown: false };
	if (route.feature) {
		const p = byPath.get(redirected(site, `${page}/${route.feature}`));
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

/** The headings "On this page" lists, for `ui.toc`: an `h2` at level 1, an `h3` under it. None for a page with fewer than two. */
export const outlineItems = (page) => ((page?.headings?.length ?? 0) < 2 ? [] : page.headings.map((h) => ({ id: h.id, text: h.text, level: h.level - 1 })));

/** The pages that link to one, as `{ path, title, tab }` in docs.json order. */
export function backlinks(site, page) {
	const from = new Set(page?.linkedFrom ?? []);
	return site.pages.filter((p) => from.has(p.path)).map((p) => ({ path: p.path, title: p.title, tab: tabOf(site, p.path)?.title ?? "" }));
}
