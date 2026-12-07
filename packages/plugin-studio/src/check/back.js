// The `back` rule: a vault app draws no Back of its own. The tab has Back and Forward, and they walk the screens the app
// reports with api.view.page (the app-pages shell's ctx.go, an app-vite app's useRoute). Found:
//   - a button whose text is "Back", "Go back" or starts "Back to": `button(el, { text: "Back" })`, `createEl("button",
//     { text: … })`, a JSX button element with that text, or one in a markup string
//   - an icon-only `chevron-left` / `arrow-left` button: `button(el, { icon: "arrow-left", label: … })` with no text, unless
//     its tooltip says it is a pager's ("Previous month", "Earlier"): that steps through items, not back to another screen
//   - `history.back()` and `router.back()` (also `ctx.back()`, the shell's old Back)
// Anything else that is not a Back is kept with `hel-ignore back: <reason>`.

import { lineAt } from "./js.js";

const BACK_TEXT = /^\s*(back|go back|back to\b.*)\s*$/i;
const BACK_ICONS = new Set(["chevron-left", "arrow-left"]);
const PAGER = /^\s*(previous|earlier|older)\b/i;
const BUTTON_CALLS = new Set(["button", "iconButton"]);
const MARKUP = /<button\b[^<>]*>\s*(back|go back|back to\b[^<]*)\s*<\/button>/gi;
const BACK_CALL = /(^|\.)(history|router|ctx)\.back$/;

const USE = {
	text: "Draw no Back: report each screen with api.view.page (ctx.go in an app-pages app, useRoute in an app-vite app), and the tab's Back and Forward walk them",
	ds: null,
};
const finding = (message) => ({ rule: "back", message, use: USE });

export const backCall = (callee) => (BACK_CALL.test(callee) ? finding(`${callee}() draws the app's own Back`) : null);

/** The `key: "string"` pairs of the object literals among a call's arguments, from the `(` at `open`. */
function stringProps(tokens, open) {
	const props = {};
	let parens = 0;
	let braces = 0;
	for (let k = open; k < tokens.length; k++) {
		const { v, t } = tokens[k];
		if (t === "punct") {
			if (v === "(") parens++;
			else if (v === ")" && --parens === 0) break;
			else if (v === "{") braces++;
			else if (v === "}") braces--;
		}
		// Only the call's own object (one paren, one brace deep), not a callback's.
		if (parens !== 1 || braces !== 1) continue;
		if ((t === "id" || t === "str") && tokens[k + 1]?.v === ":" && tokens[k + 2]?.t === "str" && ["{", ","].includes(tokens[k - 1]?.v)) props[v] ??= tokens[k + 2].v;
	}
	return props;
}

/** The words of a JSX `<button …>words</button>` whose `<` is at `k`, or null. */
function jsxButtonText(tokens, k) {
	if (tokens[k].v !== "<" || tokens[k + 1]?.v !== "button") return null;
	let depth = 0;
	let i = k + 2;
	for (; i < tokens.length; i++) {
		const v = tokens[i].v;
		if (v === "{") depth++;
		else if (v === "}") depth--;
		else if (depth === 0 && v === "/" && tokens[i + 1]?.v === ">") return null;
		else if (depth === 0 && v === ">") break;
	}
	const words = [];
	for (i++; i < tokens.length && tokens[i].t === "id"; i++) words.push(tokens[i].v);
	return tokens[i]?.v === "<" && tokens[i + 1]?.v === "/" && words.length ? words.join(" ") : null;
}

/** `add(line, finding)` for each Back a source draws. */
export function backButtons(tokens, add) {
	for (let k = 0; k < tokens.length - 1; k++) {
		const tok = tokens[k];
		const jsx = jsxButtonText(tokens, k);
		if (jsx != null && BACK_TEXT.test(jsx)) add(tok.line, finding(`A button whose text is "${jsx}"`));
		if (tok.t === "str") for (const m of tok.v.matchAll(MARKUP)) add(lineAt(tok, m.index), finding(`A button whose text is "${m[1].trim()}"`));
		if (tok.t !== "id" || tokens[k + 1].v !== "(") continue;
		const makesButton = BUTTON_CALLS.has(tok.v) || (["createEl", "createElement"].includes(tok.v) && tokens[k + 2]?.t === "str" && tokens[k + 2].v === "button");
		if (!makesButton) continue;
		const p = stringProps(tokens, k + 1);
		if (p.text != null && BACK_TEXT.test(p.text)) add(tok.line, finding(`A button whose text is "${p.text.trim()}"`));
		else if (p.text == null && BACK_ICONS.has(p.icon) && !PAGER.test(p.label ?? "")) add(tok.line, finding(`An icon-only ${p.icon} button`));
	}
}
