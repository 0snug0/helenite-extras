// Guides: one page of docs/dev (or the design-system reference) at a time, a card per section, each with the Design
// System pages it uses. Route: guide=<id> section=<id>. Picking a guide is a screen (Back returns to the last one);
// jumping to a section replaces the current one.
import { useLayoutEffect, useRef } from "preact/hooks";
import { card, dropdown, sectionHeading, toolbar } from "@helenite/ui-kit";
import { GUIDES } from "../docs/docs.js";
import { blocks, designLinks } from "../docs/render.js";
import { Kit, useStored } from "../kit.jsx";

const KIND = { plugin: "Plugins", app: "Vault apps", theme: "Themes" };
const known = (id) => GUIDES.find((g) => g.id === id) ?? null;
const plain = (s) => s.replace(/`/g, "");

export default function Guides({ api, active, params, go, open, store }) {
	const [saved, save, loaded] = useStored(store, "guide", null);
	const guide = known(params.guide) ?? known(saved) ?? GUIDES[0];
	useLayoutEffect(() => { if (loaded && saved !== guide.id) save(guide.id); }, [guide.id, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
	const cards = useRef(new Map());

	// The cards are drawn first: reveal() below needs them.
	const page = (el) => {
		const pageEl = el.ownerDocument.createElement("div");
		pageEl.className = "hel-page";
		el.appendChild(pageEl);
		cards.current.clear();
		sectionHeading(pageEl, { title: guide.title, level: 1 });
		const ctx = { api, guide: guide.id, go: (_page, to) => go(to) };
		for (const s of guide.sections) {
			const c = card(pageEl, { title: plain(s.title) });
			c.el.dataset.section = s.id;
			blocks(c.body, s.blocks, ctx);
			designLinks(c.footer, s.links, { api });
			cards.current.set(s.id, c);
		}
	};

	const bar = (el) => {
		const t = toolbar(el, { label: "Guide" });
		dropdown(t, {
			label: "Guide",
			value: guide.id,
			options: GUIDES.map((g) => ({ value: g.id, text: `${g.title} (${KIND[g.kind]})` })),
			onChange: (id) => go({ guide: id }),
		});
		dropdown(t, {
			label: "Section",
			value: params.section && guide.sections.some((s) => s.id === params.section) ? params.section : guide.sections[0]?.id,
			options: guide.sections.map((s) => ({ value: s.id, text: s.level === 3 ? `· ${plain(s.title)}` : plain(s.title) })),
			onChange: (id) => go({ guide: guide.id, section: id }, { replace: true }),
		});
	};

	// Scrolls to the section the route names, once its card is there and the page is shown.
	useLayoutEffect(() => {
		if (active && params.section) cards.current.get(params.section)?.el.scrollIntoView?.({ block: "start" });
	}, [active, guide.id, params.section]);

	return (
		<>
			<Kit draw={bar} deps={[guide.id, params.section]} />
			<Kit draw={page} deps={[guide.id]} />
		</>
	);
}
