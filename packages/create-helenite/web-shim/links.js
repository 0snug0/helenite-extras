// Addresses of pages, and plain links in a sealed frame.

/** A page's address under the site's root: "index" is "", "guides/start" is "guides/start/". */
export const pathOfPage = (page) => (page === "index" ? "" : `${page.replace(/\/index$/, "")}/`);

/**
 * Plain links in a sealed frame. The frame cannot open a tab or move the address bar, so the page around it does: a link
 * to this app opens there, any other in a new tab. Links the app handles itself (`preventDefault`) are left to it.
 */
export function followLinks(win, base, config, page) {
	const doc = win.document;
	const follow = (e) => {
		const a = e.target?.closest?.("a[href]");
		if (!a || e.defaultPrevented || (e.type === "auxclick" && e.button !== 1)) return;
		const href = a.getAttribute("href");
		const url = new URL(href, win.location.href);
		if (href.startsWith("#")) {
			// Its own section: scroll there, and keep it in the address.
			const to = doc.getElementById(decodeURIComponent(href.slice(1)));
			if (!to) return;
			e.preventDefault();
			to.scrollIntoView();
			page.route(`${page.path.split("#")[0]}${href}`, true);
			return;
		}
		e.preventDefault();
		const newTab = e.type === "auxclick" || e.metaKey || e.ctrlKey || e.shiftKey || (a.target && a.target !== "_self");
		const rest = `${url.search}${url.hash}`;
		const own = config.pages.some((p) => `/${pathOfPage(p.page)}` === (url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`));
		let path = null;
		if (url.host === win.location.host && url.pathname.startsWith(base)) path = `${url.pathname.slice(base.length)}${rest}`;
		else if (href.startsWith("/") && !href.startsWith("//") && own) path = `${url.pathname.slice(1)}${rest}`;
		if (path === null) page.send({ type: "open", url: url.href });
		else if (newTab) page.send({ type: "open", url: new URL(path, page.base).href });
		else page.send({ type: "load", path });
	};
	doc.addEventListener("click", follow);
	doc.addEventListener("auxclick", follow);
}
