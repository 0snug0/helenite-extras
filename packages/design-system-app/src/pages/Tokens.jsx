// Tokens page: the CSS variables of the current theme, read live from the frame, grouped in a table with a swatch of
// each. They follow a theme or light/dark change by themselves; the filter and the group are not screens, so they stay
// out of the route.
import * as kit from "@helenite/ui-kit";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Kit } from "../Kit.jsx";
import { GROUPS, collectNames, groupTokens, swatchKind } from "../tokens.js";

export function Tokens() {
	const [names, setNames] = useState(() => collectNames());
	const [query, setQuery] = useState("");
	const [only, setOnly] = useState("all");
	const table = useRef(null);
	const count = useRef(null);
	const rescan = () => setNames(collectNames());

	// The host re-sends the theme by changing <body>'s class and inline variables.
	useEffect(() => {
		let timer = 0;
		const watch = new MutationObserver(() => {
			clearTimeout(timer);
			timer = setTimeout(rescan, 100);
		});
		watch.observe(document.body, { attributes: true, attributeFilter: ["class", "style"] });
		return () => {
			watch.disconnect();
			clearTimeout(timer);
		};
	}, []);

	useLayoutEffect(() => {
		const cs = getComputedStyle(document.body);
		const { total, groups } = groupTokens(names, (n) => cs.getPropertyValue(n), { query, only });
		table.current?.setGroups(groups);
		if (count.current) count.current.textContent = total === 1 ? "1 token" : `${total} tokens`;
	}, [names, query, only]);

	return (
		<div class="ds-tokens">
			<Kit
				deps={[]}
				draw={(el) => {
					const bar = kit.toolbar(el, { label: "Filters", sticky: true });
					kit.searchInput(bar, { placeholder: "Filter tokens", onSearch: setQuery });
					kit.dropdown(bar, {
						label: "Group",
						options: [{ value: "all", text: "All groups" }, ...GROUPS.map((g) => ({ value: g, text: g }))],
						value: "all",
						onChange: setOnly,
					});
					kit.button(bar, { variant: "icon", icon: "refresh-cw", label: "Read the tokens again", onClick: rescan });
					count.current = kit.statusText(bar, "");
					table.current = kit.table(el, {
						columns: [
							{ key: "preview", title: "Preview", fit: true, cell: (t, td) => preview(td, t) },
							{ key: "name", title: "Token", cell: (t) => t.name },
							{ key: "value", title: "Value", cell: (t) => t.value },
						],
						rowData: (t) => ({ token: t.name, group: t.group }),
						empty: "No tokens match.",
						groups: [],
					});
					return () => {
						table.current = null;
						count.current = null;
					};
				}}
			/>
		</div>
	);
}

function preview(td, token) {
	const kind = swatchKind(token);
	if (kind) kit.swatch(td, { kind, value: `var(${token.name})`, label: token.name, title: token.value });
}
