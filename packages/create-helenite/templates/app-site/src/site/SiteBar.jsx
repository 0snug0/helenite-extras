// The site's bar, one line, sticky at the top: the site's name on the left, then the page tabs and the bar's primary
// button. In a narrow pane the tabs and the button fold into one icon button ("Pages") that opens a menu of them.
import { useLayoutEffect, useRef } from "preact/hooks";
import { button, openMenu, tabs, toolbar } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { pathOfPage } from "./links.js";

export function SiteBar({ site, pages, active, narrow, open, follow, hrefOf }) {
	const strip = useRef(null);
	useLayoutEffect(() => strip.current?.setValue(active ?? ""), [active]);
	const current = useRef(active);
	current.current = active;
	return (
		<Part draw={(el) => {
			const bar = toolbar(el, { sticky: true, label: "Site" });
			bar.classList.add("hsite-bar");
			const doc = bar.ownerDocument;
			const name = doc.createElement("span");
			name.className = "hsite-name";
			// The logo (site.json `logo`) before the name; with `logoDark`, the theme shows one of the two (site.css).
			for (const [src, tone] of [[site.logo, site.logoDark ? "light" : ""], [site.logo && site.logoDark, "dark"]]) {
				if (!src) continue;
				const img = doc.createElement("img");
				img.className = tone ? `hsite-logo is-${tone}` : "hsite-logo";
				img.src = src;
				img.alt = "";
				img.setAttribute("aria-hidden", "true");
				name.appendChild(img);
			}
			const text = doc.createElement("span");
			text.className = "hsite-name-text";
			text.textContent = site.name;
			name.appendChild(text);
			bar.appendChild(name);
			if (narrow) {
				const menu = button(bar, {
					icon: "menu", label: "Pages", variant: "icon",
					onClick: (e) => openMenu([
						...pages.map((p) => ({ title: p.title, checked: p.page === current.current, onClick: () => open(p.page) })),
						...(site.action ? ["separator", { title: site.action.text, onClick: () => follow(site.action.href) }] : []),
					], e),
				});
				menu.el.title = "Pages";
				menu.el.setAttribute("aria-haspopup", "menu");
				menu.el.classList.add("hel-toolbar-end");
				return { cleanup: () => { strip.current = null; } };
			}
			if (pages.length > 1) {
				strip.current = tabs(bar, { tabs: pages.map((p) => ({ id: p.page, text: p.title })), value: active ?? "", onSelect: (id) => open(id) });
				strip.current.el.querySelectorAll(".hel-tab").forEach((b, i) => { b.dataset.href = pathOfPage(pages[i].page); });
			}
			if (site.action) {
				const cta = button(bar, { text: site.action.text, variant: "primary", onClick: () => follow(site.action.href) });
				const href = hrefOf(site.action.href);
				if (href) cta.el.dataset.href = href;
				if (pages.length < 2) cta.el.classList.add("hel-toolbar-end");
			}
			return { cleanup: () => { strip.current = null; } };
		}} deps={[narrow, site, pages]} />
	);
}
