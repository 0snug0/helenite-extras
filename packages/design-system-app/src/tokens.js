// The theme's tokens: every CSS custom property in the frame, read live and grouped. Pure apart from `collectNames`,
// which reads the document.

export const GROUPS = ["Colours", "Spacing and sizes", "Radius", "Typography", "Shadows", "Other"];
const COLOR_RE = /^(#|rgb|hsl|color\(|color-mix|oklch|oklab|lch|lab)/i;
const LENGTH_RE = /^-?[\d.]+(px|rem|em)$/;
/** The swatch each group draws; Typography picks one of the font kinds, and "Other" has none. */
const KINDS = { Colours: "color", "Spacing and sizes": "size", Radius: "radius", Shadows: "shadow" };

/**
 * The names of every custom property in the frame. The host's variables arrive inline on <html> and <body>; a theme
 * and the design system add theirs in stylesheets. A `theme: isolate` app has no theme sheet, and a sheet from another
 * origin cannot be read.
 */
export function collectNames(doc = document) {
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
	add(doc.documentElement.style);
	add(doc.body.style);
	for (const sheet of doc.styleSheets) {
		try {
			walk(sheet.cssRules);
		} catch {}
	}
	return [...names].sort();
}

const isColour = (value) => typeof CSS !== "undefined" && CSS.supports?.("color", value);

export function groupOf(name, value) {
	if (/shadow|-ring/.test(name) && !/color/.test(name)) return "Shadows";
	if (/radius/.test(name)) return "Radius";
	if (/font|line-height|text-size|weight|^--h[1-6]-/.test(name) && !COLOR_RE.test(value)) return "Typography";
	if (LENGTH_RE.test(value) && /^--(size|spacing|gap)|-(size|spacing|width|height|gap|padding|margin)(-|$)/.test(name)) return "Spacing and sizes";
	if (COLOR_RE.test(value) || (/color|background|text-|interactive|border|accent/.test(name) && isColour(value))) return "Colours";
	return "Other";
}

/** The swatch kind for a token, or null for none. */
export function swatchKind({ name, value, group }) {
	if (group !== "Typography") return KINDS[group] ?? null;
	if (/weight/.test(name)) return "font-weight";
	if (LENGTH_RE.test(value) && /size|^--font-(ui|text)/.test(name)) return "font-size";
	return "font-family";
}

/**
 * The tokens to show, grouped in GROUPS' order with empty groups left out: `[{ title, rows }]` and the total.
 * `valueOf(name)` is the computed value; tokens without one are skipped.
 */
export function groupTokens(names, valueOf, { query = "", only = "all" } = {}) {
	const q = query.trim().toLowerCase();
	const groups = new Map(GROUPS.map((g) => [g, []]));
	let total = 0;
	for (const name of names) {
		const value = valueOf(name).trim();
		if (!value) continue;
		if (q && !name.toLowerCase().includes(q) && !value.toLowerCase().includes(q)) continue;
		const group = groupOf(name, value);
		if (only !== "all" && group !== only) continue;
		groups.get(group).push({ name, value, group });
		total++;
	}
	return { total, groups: [...groups].filter(([, rows]) => rows.length).map(([g, rows]) => ({ title: `${g} (${rows.length})`, rows })) };
}
