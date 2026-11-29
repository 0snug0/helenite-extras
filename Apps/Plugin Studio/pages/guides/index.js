// Guides: one page of docs/dev (or the design-system reference) at a time, a card per section, each with the
// Design System pages it uses. Params: guide=<id> section=<id> (read-only: they only choose what is shown).
import * as kit from "../../ui-kit.js";
import { GUIDES } from "../../docs.js";
import { blocks, designLinks } from "../../render.js";

const KIND = { plugin: "Plugins", app: "Vault apps", theme: "Themes" };
const known = (id) => GUIDES.find((g) => g.id === id);

export default async function mount(host, ctx) {
	const { api } = ctx;
	kit.setBridge(api);
	const bar = kit.toolbar(host, { label: "Guide" });
	const pick = kit.dropdown(bar, {
		label: "Guide",
		options: GUIDES.map((g) => ({ value: g.id, text: `${g.title} (${KIND[g.kind]})` })),
		onChange: (id) => show({ guide: id }),
	});
	let jump = null;
	const page = host.ownerDocument.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);

	let guide = null;
	const cards = new Map();

	function draw(g) {
		guide = g;
		pick.setValue(g.id);
		page.replaceChildren();
		cards.clear();
		jump?.el.remove();
		jump = kit.dropdown(bar, {
			label: "Section",
			options: g.sections.map((s) => ({ value: s.id, text: s.level === 3 ? `· ${s.title.replace(/`/g, "")}` : s.title.replace(/`/g, "") })),
			onChange: (id) => reveal(id),
		});
		kit.sectionHeading(page, { title: g.title, level: 1 });
		for (const s of g.sections) {
			const card = kit.card(page, { title: s.title.replace(/`/g, "") });
			card.el.dataset.section = s.id;
			blocks(card.body, s.blocks, { api, guide: g.id, go: ctx.go });
			designLinks(card.footer, s.links, { api });
			cards.set(s.id, card);
		}
	}

	function reveal(id) {
		const card = cards.get(id);
		if (!card) return;
		jump.setValue(id);
		card.el.scrollIntoView?.({ block: "start" });
	}

	async function show(p = {}) {
		const g = known(p.guide) ?? guide ?? known(await Promise.resolve(ctx.store.get("guide")).catch(() => null)) ?? GUIDES[0];
		if (g !== guide) draw(g);
		Promise.resolve(ctx.store.set("guide", g.id)).catch(() => {});
		if (p.section) reveal(p.section);
	}

	const off = ctx.onParams((p) => show(p ?? {}));
	await show(ctx.params ?? {});
	return () => {
		off?.();
		bar.remove();
		page.remove();
	};
}
