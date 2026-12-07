// One feature: what it is, what it does, and where it lives in the code. A feature with an `open` target gets a button
// that opens another Helenite app (a note in the web page tells the reader to open Helenite instead).
import { button, card, chip, keyValue } from "@helenite/ui-kit";
import { Kit } from "../kit.jsx";

export default function Feature({ api, group, feature, go }) {
	const draw = (el) => {
		const c = card(el, { title: feature.title, prose: true });
		if (feature.planned) chip(c.head, "Planned");
		const doc = c.body.ownerDocument;
		for (const p of feature.body) {
			const para = doc.createElement("p");
			para.textContent = p;
			c.body.append(para);
		}
		const list = doc.createElement("ul");
		for (const text of feature.points) {
			const li = doc.createElement("li");
			li.textContent = text;
			list.append(li);
		}
		c.body.append(list);
		if (feature.where.length) keyValue(c.body, [{ key: "Where it lives", value: feature.where }]);
		button(c.footer, { text: `All of ${group.title}`, icon: "arrow-left", onClick: () => go({}) });
		if (feature.open) button(c.footer, { text: feature.open.text, icon: "external-link", variant: "primary", onClick: () => api.workspace?.openApp?.(feature.open.app) });
	};
	return (
		<div class="hel-page is-readable hdocs-feature">
			<Kit draw={draw} deps={[feature]} />
		</div>
	);
}
