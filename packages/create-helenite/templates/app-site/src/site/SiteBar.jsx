// The site's bar, one line, sticky at the top: the site's name on the left, then the tabs (a page, or a link to an app
// or the web), the app's own icon buttons (`tools`) and the bar's primary button, last. In a narrow pane the tabs and
// the button fold into one icon button ("Pages") that opens a menu of them.
import { useLayoutEffect, useRef } from "preact/hooks";
import { button, openMenu, tabs, toolbar } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { pathOfPage } from "./links.js";

const NO_TOOLS = [];

export function SiteBar({ site, tabs: items, tools = NO_TOOLS, active, narrow, open, follow, hrefOf }) {
	const strip = useRef(null);
	useLayoutEffect(() => strip.current?.setValue(active ?? ""), [active]);
	const current = useRef(active);
	current.current = active;
	// A page with no tab (the Download page) has none chosen: `setValue` ignores it, so the bar is drawn again.
	const listed = items.some((t) => t.page === active);
	// The bar is drawn once per layout; its buttons call the latest `open` and `follow` (they carry the route).
	const act = useRef({ open, follow });
	act.current = { open, follow };
	open = (name) => act.current.open(name);
	follow = (href) => act.current.follow(href);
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
			const addTools = () => {
				for (const t of tools) {
					const b = button(bar, { icon: t.icon, label: t.label, variant: "icon", pressed: t.pressed, onClick: t.onClick });
					b.el.title = t.label;
				}
			};
			if (narrow) {
				addTools();
				const menu = button(bar, {
					icon: "menu", label: "Pages", variant: "icon",
					onClick: (e) => openMenu([
						...items.map((t) => (t.page ? { title: t.title, checked: t.page === current.current, onClick: () => open(t.page) } : { title: t.title, onClick: () => follow(t.href) })),
						...(site.action ? ["separator", { title: site.action.text, onClick: () => follow(site.action.href) }] : []),
					], e),
				});
				menu.el.title = "Pages";
				menu.el.setAttribute("aria-haspopup", "menu");
				return { cleanup: () => { strip.current = null; } };
			}
			if (items.length > 1 || items.some((t) => t.href)) {
				// A link is a tab that never stays chosen: it opens its target and the strip shows the page again.
				const idOf = (t, i) => t.page ?? `link:${i}`;
				const pick = (id) => {
					const i = items.findIndex((t, n) => idOf(t, n) === id);
					if (items[i].page) return open(items[i].page);
					strip.current?.setValue(current.current ?? "");
					follow(items[i].href);
				};
				strip.current = tabs(bar, { tabs: items.map((t, i) => ({ id: idOf(t, i), text: t.title })), value: active ?? "", onSelect: pick });
				strip.current.el.querySelectorAll(".hel-tab").forEach((b, i) => {
					const href = items[i].page ? pathOfPage(items[i].page) : hrefOf(items[i].href);
					if (href) b.dataset.href = href;
				});
			}
			addTools();
			if (site.action) {
				const cta = button(bar, { text: site.action.text, variant: site.action.quiet ? undefined : "primary", onClick: () => follow(site.action.href) });
				const href = hrefOf(site.action.href);
				if (href) cta.el.dataset.href = href;
			}
			return { cleanup: () => { strip.current = null; } };
		}} deps={[narrow, site, items, tools, listed]} />
	);
}
