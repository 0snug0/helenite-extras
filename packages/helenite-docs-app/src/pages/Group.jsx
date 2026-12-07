// One group: its intro and a card per feature. A card's button opens the feature (a route, so Back returns here).
import { button, card, chip, columnGrid } from "@helenite/ui-kit";
import { Kit } from "../kit.jsx";

/** The intro card: the problem, the comparisons, the build loop, with buttons to the features that answer them. */
function drawIntro(el, intro, open) {
	const c = card(el, { title: "Why Helenite", prose: true });
	c.el.dataset.intro = "";
	for (const text of [intro.problem, intro.obsidian, intro.vscode, intro.loop]) {
		const p = c.body.ownerDocument.createElement("p");
		p.textContent = text;
		c.body.append(p);
	}
	for (const l of intro.links) button(c.footer, { text: l.text, icon: "arrow-right", onClick: () => open(l) });
}

export default function Group({ group, intro, go, open }) {
	const draw = (el) => {
		const grid = columnGrid(el, { min: 240 });
		for (const f of group.features) {
			const c = card(grid, { title: f.title });
			c.el.dataset.feature = f.id;
			if (f.planned) chip(c.head, "Planned");
			const text = c.body.ownerDocument.createElement("div");
			text.className = "hdocs-muted";
			text.textContent = f.summary;
			c.body.append(text);
			button(c.footer, { text: "Read more", icon: "arrow-right", onClick: () => go({ feature: f.id }) });
		}
	};
	return (
		<div class="hel-page hdocs-group">
			{intro && <Kit draw={(el) => drawIntro(el, intro, open)} deps={[intro]} />}
			<p class="hdocs-muted hdocs-intro">{group.intro}</p>
			<Kit draw={draw} deps={[group]} />
		</div>
	);
}
