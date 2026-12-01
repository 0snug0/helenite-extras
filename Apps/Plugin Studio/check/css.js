// A small CSS walker for the design-system checks: rules with their selectors and declarations, and the comments,
// each with its line. Strings and parentheses are skipped over, so a brace or semicolon inside them ends nothing.

const lines = (s) => s.split("\n").length - 1;

/** Splits at top-level occurrences of the characters `at` matches (not inside parentheses, brackets or strings). */
export function splitTop(text, at) {
	const out = [];
	let depth = 0;
	let cur = "";
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === '"' || c === "'") {
			let j = i + 1;
			while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
			cur += text.slice(i, j + 1);
			i = j;
			continue;
		}
		if (c === "(" || c === "[") depth++;
		else if ((c === ")" || c === "]") && depth) depth--;
		if (!depth && at.test(c)) {
			out.push(cur);
			cur = "";
		} else cur += c;
	}
	out.push(cur);
	return out.map((s) => s.trim()).filter(Boolean);
}

/** Longer than any selector written by hand: `& &` nested in itself doubles each level. */
const LONGEST = 2000;

/** A nested rule's selectors with the parent's in place: `&:hover` under `.a` is `.a:hover`. */
function nest(selectors, parents) {
	if (!parents.length) return selectors;
	const out = [];
	for (const p of parents.slice(0, 20)) {
		for (const s of selectors) {
			const length = s.includes("&") ? s.length + (s.split("&").length - 1) * p.length : p.length + s.length;
			out.push(length > LONGEST ? s : s.includes("&") ? s.replaceAll("&", p) : `${p} ${s}`);
		}
	}
	return out.slice(0, 100);
}

/**
 * `rules`: every `{ }` block in order, as `{ selectors, own, line, decls: [{ prop, value, line }], keyframes, fontFace }`.
 * `own` is the selectors as written. An at-rule block (`@media`) has none: its declarations take the enclosing rule's.
 */
export function parseCss(text) {
	const rules = [];
	const comments = [];
	const stack = [];
	let buf = "";
	// Whether the buffer holds nothing but space (asking the string itself, at every character, costs its length).
	let blank = true;
	let start = 1;
	let line = 1;
	// The last line something other than a comment was on.
	let code = 0;
	let depth = 0;

	const reset = () => {
		buf = "";
		blank = true;
	};
	const take = (s) => {
		if (blank && /\S/.test(s)) {
			blank = false;
			start = line;
		}
		if (/\S/.test(s)) code = line;
		buf += s;
	};

	const declaration = () => {
		const rule = stack.at(-1);
		const colon = buf.indexOf(":");
		if (rule && colon > 0 && !/^\s*@/.test(buf)) {
			const name = buf.slice(0, colon).trim();
			const value = buf.slice(colon + 1).replace(/!\s*important\s*$/i, "").trim();
			if (value) rule.decls.push({ prop: name.startsWith("--") ? name : name.toLowerCase(), value, line: start });
		}
		reset();
	};

	const open = () => {
		const prelude = buf.trim();
		const parent = stack.at(-1);
		const at = prelude.startsWith("@");
		const keyframes = Boolean(parent?.keyframes) || /^@[\w-]*keyframes\b/i.test(prelude);
		const own = at || keyframes ? [] : splitTop(prelude, /,/);
		const rule = {
			// The at-rule as written (`@media (max-width: 600px)`), or empty for a rule with selectors.
			at: at ? prelude : "",
			own,
			selectors: at ? parent?.selectors ?? [] : keyframes ? [] : nest(own, parent?.selectors ?? []),
			line: prelude ? start : line,
			decls: [],
			keyframes,
			fontFace: Boolean(parent?.fontFace) || /^@font-face\b/i.test(prelude),
		};
		rules.push(rule);
		stack.push(rule);
		reset();
	};

	for (let i = 0; i < text.length; i++) {
		let c = text[i];
		if (c === "/" && text[i + 1] === "*") {
			let end = text.indexOf("*/", i + 2);
			if (end < 0) end = text.length;
			const body = text.slice(i + 2, end);
			const from = line;
			const alone = code !== line;
			line += lines(body);
			comments.push({ text: body, line: from, endLine: line, alone });
			i = end + 1;
			if (!blank) buf += " ";
			continue;
		}
		if (c === '"' || c === "'") {
			let j = i + 1;
			while (j < text.length && text[j] !== c && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1;
			take(text.slice(i, j + 1));
			if (text[j] === "\n") line++;
			i = j;
			continue;
		}
		if (c === "(") depth++;
		else if (c === ")" && depth) depth--;
		if (!depth && (c === "{" || c === ";" || c === "}")) code = line;
		if (!depth && c === "{") open();
		else if (!depth && c === ";") declaration();
		else if (!depth && c === "}") {
			declaration();
			stack.pop();
		} else {
			if (c === "\n") line++;
			take(c);
		}
	}
	declaration();
	return { rules, comments };
}

/** The declarations of an inline style (`a: b; c: d`), all on the line given. */
export function declarations(text, line = 1) {
	const [rule] = parseCss(`x{${text}}`).rules;
	return rule.decls.map((d) => ({ ...d, line: d.line + line - 1 }));
}

/** The compound a selector styles: what follows its last combinator. */
export function subject(selector) {
	return splitTop(selector, /[\s>+~]/).at(-1) ?? "";
}

/** A compound without `:not(…)`, `:has(…)` and attribute values, whose names are not what it selects. */
export function ownNames(compound) {
	let out = "";
	let skip = 0;
	for (let i = 0; i < compound.length; i++) {
		if (!skip) {
			const m = /^(:(?:not|has)\(|\[)/i.exec(compound.slice(i));
			if (m) {
				skip = 1;
				i += m[0].length - 1;
				continue;
			}
			out += compound[i];
		} else if (compound[i] === "(" || compound[i] === "[") skip++;
		else if (compound[i] === ")" || compound[i] === "]") skip--;
	}
	return out;
}
