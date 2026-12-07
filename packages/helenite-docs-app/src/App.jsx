// The Helenite features guide: four groups behind nav tabs, a card per feature, a page per feature. The screen is the
// route (`page` is the group, `feature` the open feature), so the tab's Back and Forward buttons walk them, a note can
// link to any of them (```helenite-app helenite-docs page=agents feature=reusable```), and in a browser the route is the URL hash.
import { useLayoutEffect, useRef } from "preact/hooks";
import { tabs, toolbar } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import { GROUPS, featureOf, groupOf } from "./content/index.js";
import INTRO from "./content/intro.js";
import Group from "./pages/Group.jsx";
import Feature from "./pages/Feature.jsx";
import { Kit } from "./kit.jsx";

// Short tab names where the pane is narrow, so the four tabs fit a 300px sidebar.
const SHORT = { write: "Write", agents: "Agents", ship: "Ship", build: "Build" };

export default function App() {
	const api = useApi();
	const [route, go] = useRoute({});
	const [ref, format] = useFormat();
	const group = groupOf(route.page) ?? GROUPS[0];
	const feature = featureOf(group, route.feature);
	const narrow = format === "narrow";

	const strip = useRef(null);
	useLayoutEffect(() => strip.current?.setValue(group.id), [group.id]);
	const nav = (el) => {
		const bar = toolbar(el, { sticky: true, label: "Sections" });
		strip.current = tabs(bar, {
			tabs: GROUPS.map((g) => ({ id: g.id, text: narrow ? SHORT[g.id] : g.title })),
			value: group.id,
			onSelect: (id) => go({ page: id }),
		});
		// A click on the open tab returns to its list of features.
		strip.current.el.addEventListener("click", (e) => {
			const b = e.target.closest("[data-tab]");
			if (b?.classList.contains("is-active")) go({ page: b.dataset.tab });
		}, true);
		return () => { strip.current = null; };
	};

	return (
		<div class="app hdocs-app" ref={ref}>
			<Kit draw={nav} deps={[narrow]} />
			{feature
				? <Feature api={api} group={group} feature={feature} go={(next) => go({ page: group.id, ...next })} />
				: <Group group={group} intro={group === GROUPS[0] ? INTRO : null} go={(next) => go({ page: group.id, ...next })} open={({ page, feature: f }) => go({ page, feature: f })} />}
		</div>
	);
}
