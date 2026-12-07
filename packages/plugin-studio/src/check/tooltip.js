// The `tooltip` rule: hover text comes from the design system, not a tooltip drawn by hand. A vault app frame already
// shows the design system's tooltip (ui.tooltip) for every `title`, icon button's `aria-label` and cut-short text; an
// app that draws its own label at a place calls `showTooltip` from @helenite/ui-kit; a plugin calls `setTooltip`. Found:
//   - an element given `role="tooltip"`: `setAttribute("role", "tooltip")`, `attr: { role: "tooltip" }`, JSX
//     `role="tooltip"`
//   - a stylesheet rule that places a class named like a tip (`.my-tip`, `.card-tooltip`) with `position: fixed` or
//     `absolute`
// Anything else that is not a tooltip is kept with `hel-ignore tooltip: <reason>`.

const USE = {
	text: "Use the design system's tooltip: a title or aria-label (an app frame shows it), showTooltip from @helenite/ui-kit for a label at a place, setTooltip in a plugin",
	ds: null,
};
const finding = (message) => ({ rule: "tooltip", message, use: USE });

/** The design system's own tooltip classes, which a project does not draw. */
const OWN = new Set(["tooltip", "hel-tooltip", "tooltip-arrow"]);
const CLASS = /\.([a-z0-9_-]+)/gi;
const PLACED = /^(fixed|absolute)\b/;

/** `add(line, finding)` for each element a source gives `role="tooltip"`. */
export function tooltipRoles(tokens, add) {
	for (let k = 2; k < tokens.length; k++) {
		const tok = tokens[k];
		if (tok.t !== "str" || tok.v !== "tooltip") continue;
		const before = tokens[k - 1].v;
		const name = tokens[k - 2];
		const set = before === "," && name.t === "str" && name.v === "role" && tokens[k - 3]?.v === "(";
		const prop = (before === ":" || before === "=") && name.v === "role" && (name.t === "id" || name.t === "str");
		if (set || prop) add(tok.line, finding('An element with role="tooltip": a tooltip drawn by hand'));
	}
}

/** A finding for a parsed stylesheet rule that places a tip-named class, or null. */
export function tooltipRule(rule) {
	if (!rule.decls.some((d) => d.prop === "position" && PLACED.test(d.value.trim()))) return null;
	for (const sel of rule.own ?? []) {
		for (const m of sel.matchAll(CLASS)) {
			const name = m[1];
			if (OWN.has(name.toLowerCase()) || !/(^|[-_])(tip|tooltip)s?$/i.test(name)) continue;
			return finding(`.${name} is a tooltip drawn by hand`);
		}
	}
	return null;
}
