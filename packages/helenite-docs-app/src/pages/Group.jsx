// One group: its intro and a card per feature. A card's button opens the feature (a route, so Back returns here).
import { button, card, chip, columnGrid } from "@helenite/ui-kit";
import { Kit } from "../kit.jsx";

export default function Group({ group, go }) {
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
			<p class="hdocs-muted hdocs-intro">{group.intro}</p>
			<Kit draw={draw} deps={[group]} />
		</div>
	);
}
