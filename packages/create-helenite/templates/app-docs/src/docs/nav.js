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

/** A tab's entries for `ui.toc`, `shift` levels in: pages, and each group and nested group as a row that folds. */
function tabItems(site, tab, shift) {
	const titles = new Map(site.pages.map((p) => [p.path, p.title]));
	const several = tab.groups.length > 1;
	const items = [];
	tab.groups.forEach((g, gi) => {
		if (!g.entries.some((e) => e.page && titles.has(e.page))) return;
		const under = shift + (several ? 1 : 0);
		if (several) items.push({ id: `@${tab.id}/${gi}`, text: g.title || `Group ${gi + 1}`, level: 1 + shift, group: true });
		g.entries.forEach((e, i) => {
			if (e.page && titles.has(e.page)) items.push({ id: e.page, text: titles.get(e.page), level: e.level + under });
			else if (e.heading !== undefined && g.entries.slice(i + 1).some((x) => x.page && titles.has(x.page))) items.push({ id: `@${tab.id}/${gi}#${i}`, text: e.heading, level: e.level + under, group: true });
		});
	});
	return items;
}

/**
 * A tab's contents for `ui.toc`: its pages, and, when it has more than one group, each group as a level-1 row that
 * folds, with its pages one level under it. Nested groups fold too and keep their level. A page's id is its path; a
 * group's id starts with `@`.
 */
export const tocItems = (site, tab) => (tab ? tabItems(site, tab, 0) : []);

/** The whole contents in one list (a narrow pane, layout B): each tab a row that folds, its contents under it. */
export function contentsItems(site) {
	const { tabs } = site.navigation;
	if (tabs.length < 2) return tocItems(site, tabs[0]);
	return tabs.flatMap((tab) => {
		const items = tabItems(site, tab, 1);
		return items.length ? [{ id: `@@${tab.id}`, text: tab.title, level: 1, group: true }, ...items] : [];
	});
}

/** The ids of the rows that fold. */
export const groupIds = (items) => items.filter((i) => i.group).map((i) => i.id);

/**
 * Where a page sits, for `ui.breadcrumbs`: its tab (when there are several), its group, any nested groups, then the
 * page. An earlier step's id is `@<the first page under it>`.
 */
export function trailOf(site, path) {
	const titles = new Map(site.pages.map((p) => [p.path, p.title]));
	const first = (entries) => entries.find((e) => e.page && titles.has(e.page))?.page ?? path;
	for (const tab of site.navigation.tabs) {
		for (const g of tab.groups) {
			const at = g.entries.findIndex((e) => e.page === path);
			if (at < 0) continue;
			const trail = [];
			if (site.navigation.tabs.length > 1 && tab.title) trail.push({ id: `@${first(tab.groups.flatMap((x) => x.entries))}`, text: tab.title });
			if (g.title) trail.push({ id: `@${first(g.entries)}`, text: g.title });
			const nested = [];
			let level = g.entries[at].level;
			for (let i = at - 1; i >= 0; i--) {
				const e = g.entries[i];
				if (e.heading === undefined || e.level >= level) continue;
				nested.unshift({ id: `@${first(g.entries.slice(i + 1))}`, text: e.heading });
				level = e.level;
			}
			return [...trail, ...nested, { id: path, text: titles.get(path) ?? path }];
		}
	}
	return [];
}

/** The page a breadcrumb step opens: a page id is itself; an earlier step opens the first page under it. */
export const pageOfItem = (id) => (id.startsWith("@") ? id.slice(1) : id);

/** The pages before and after one, in docs.json order across tabs. */
export function neighbours(site, path) {
	const i = site.pages.findIndex((p) => p.path === path);
	return { previous: i > 0 ? site.pages[i - 1] : null, next: i >= 0 && i < site.pages.length - 1 ? site.pages[i + 1] : null };
}

/**
 * Where a link in a page goes: `{ kind: "page", page }` for another page of the docs, `{ kind: "app", id }` for
 * `helenite://app/<id>`, `{ kind: "url", url }` for the web, `{ kind: "anchor", section }` for `#...`, or null. A
 * link to a heading of another page (`/guides/start#install`) carries `section` too.
 */
export function linkTarget(href, from, site) {
	if (!href) return null;
	if (href.startsWith("#")) return { kind: "anchor", section: href.slice(1) };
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
	const section = /#([^?]+)/.exec(href)?.[1] ?? "";
	return { kind: "page", page: path, ...(section ? { section } : {}) };
}
