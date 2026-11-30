// Tokens page: the CSS custom properties of the current theme, read live from the frame, grouped and previewed.
// Each preview is a ui.swatch of the token.
import * as kit from "../../vendor/ui-kit.js";

const GROUPS = ["Colours", "Spacing and sizes", "Radius", "Typography", "Shadows", "Other"];
const COLOR_RE = /^(#|rgb|hsl|color\(|color-mix|oklch|oklab|lch|lab)/i;
const LENGTH_RE = /^-?[\d.]+(px|rem|em)$/;
/** The swatch each group draws; Typography picks one of the font kinds, and "Other" has none. */
const KINDS = { Colours: "color", "Spacing and sizes": "size", Radius: "radius", Shadows: "shadow" };

// The host's variables arrive inline on <html> and <body>; a theme and the design system add theirs in stylesheets.
// A `theme: isolate` app has no theme sheet, and a sheet from another origin cannot be read.
function collectNames() {
	const names = new Set();
	const add = (style) => {
		for (let i = 0; i < style.length; i++) if (style[i].startsWith("--")) names.add(style[i]);
	};
	const walk = (rules) => {
		for (const r of rules) {
			if (r.style) add(r.style);
			if (r.cssRules) walk(r.cssRules);
		}
	};
	add(document.documentElement.style);
	add(document.body.style);
	for (const sheet of document.styleSheets) {
		try {
			walk(sheet.cssRules);
		} catch {}
	}
	return [...names].sort();
}

function groupOf(name, value) {
	if (/shadow|-ring/.test(name) && !/color/.test(name)) return "Shadows";
	if (/radius/.test(name)) return "Radius";
	if (/font|line-height|text-size|weight|^--h[1-6]-/.test(name) && !COLOR_RE.test(value)) return "Typography";
	if (LENGTH_RE.test(value) && /^--(size|spacing|gap)|-(size|spacing|width|height|gap|padding|margin)(-|$)/.test(name)) return "Spacing and sizes";
	if (COLOR_RE.test(value) || (/color|background|text-|interactive|border|accent/.test(name) && CSS.supports("color", value))) return "Colours";
	return "Other";
}

function fontKind(name, value) {
	if (/weight/.test(name)) return "font-weight";
	if (LENGTH_RE.test(value) && /size|^--font-(ui|text)/.test(name)) return "font-size";
	return "font-family";
}

function preview(td, { name, value, group }) {
	const kind = group === "Typography" ? fontKind(name, value) : KINDS[group];
	if (kind) kit.swatch(td, { kind, value: `var(${name})`, label: name, title: value });
}

export default function tokens(host) {
	kit.callout(host, { tone: "info", text: "The CSS variables of the current theme, read live. They follow a theme or light/dark change." });
	const bar = kit.toolbar(host, { label: "Filters" });
	let query = "";
	let only = "all";
	kit.searchInput(bar, {
		placeholder: "Filter tokens",
		onSearch: (q) => {
			query = q.trim().toLowerCase();
			draw();
		},
	});
	kit.dropdown(bar, {
		label: "Group",
		options: [{ value: "all", text: "All groups" }, ...GROUPS.map((g) => ({ value: g, text: g }))],
		value: only,
		onChange: (g) => {
			only = g;
			draw();
		},
	});
	kit.button(bar, { text: "Refresh", onClick: () => draw(true) });
	const count = kit.statusText(bar, "");

	let names = collectNames();
	const table = kit.table(host, {
		columns: [
			{ key: "preview", title: "Preview", fit: true, cell: (t, td) => preview(td, t) },
			{ key: "name", title: "Token", cell: (t) => t.name },
			{ key: "value", title: "Value", cell: (t) => t.value },
		],
		rowData: (t) => ({ token: t.name, group: t.group }),
		empty: "No tokens match.",
		groups: [],
	});

	function draw(rescan) {
		if (rescan) names = collectNames();
		const cs = getComputedStyle(document.body);
		const groups = new Map(GROUPS.map((g) => [g, []]));
		let total = 0;
		for (const name of names) {
			const value = cs.getPropertyValue(name).trim();
			if (!value) continue;
			if (query && !name.toLowerCase().includes(query) && !value.toLowerCase().includes(query)) continue;
			const group = groupOf(name, value);
			if (only !== "all" && group !== only) continue;
			groups.get(group).push({ name, value, group });
			total++;
		}
		table.setGroups([...groups].filter(([, rows]) => rows.length).map(([g, rows]) => ({ title: `${g} (${rows.length})`, rows })));
		count.textContent = total === 1 ? "1 token" : `${total} tokens`;
	}
	draw();

	// The host re-sends the theme by changing <body>'s class and inline variables.
	let timer = 0;
	const watch = new MutationObserver(() => {
		clearTimeout(timer);
		timer = setTimeout(() => draw(true), 100);
	});
	watch.observe(document.body, { attributes: true, attributeFilter: ["class", "style"] });

	return {
		destroy: () => {
			watch.disconnect();
			clearTimeout(timer);
		},
	};
}
