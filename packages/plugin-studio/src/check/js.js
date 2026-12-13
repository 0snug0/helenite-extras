// A small JavaScript and TypeScript reader for the design-system checks. It is not a parser: it makes tokens with
// their lines (comments and regular expressions set aside, strings and templates read), and walks them saying where
// each string sits: the call it is an argument of, the property it is the value of, what it is assigned to.

/** Stands for a template's `${…}` in the template's text. */
export const HOLE = "\u0000";

const OPERATORS = [">>>=", "===", "!==", "**=", "<<=", ">>=", ">>>", "...", "&&=", "||=", "??=", "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "**", "<<", ">>"];
/** Words after which a string or a regular expression may start, as after an operator. */
const KEYWORDS = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof", "yield", "await", "default", "from", "import", "as", "extends", "is", "keyof", "satisfies"]);

const ESCAPES = { n: "\n", t: "\t", r: "\r" };
const unescape = (s) => s.replace(/\\(\r?\n)|\\(.)/g, (_, nl, c) => (nl ? "" : ESCAPES[c] ?? c));

/** The line of a place in a string token's text: a template's `breaks` are where its source lines end in that text. */
export const lineAt = (token, at) => {
	let n = 0;
	while (n < (token.breaks?.length ?? 0) && token.breaks[n] < at) n++;
	return token.line + n;
};

/** `{ tokens, comments }`. A token is `{ t: "id" | "num" | "str" | "regex" | "punct", v, line, at, end, nl }`. */
export function lex(source, { jsx = false } = {}) {
	const tokens = [];
	const comments = [];
	let i = 0;
	let line = 1;
	let nl = false;
	// The last line code was on: a comment on any other line stands alone.
	let code = 0;

	const push = (t, v, at, end) => {
		tokens.push({ t, v, line, at, end, nl });
		nl = false;
		// A JSX `{` before a comment leaves it alone on its line.
		if (v !== "{") code = line;
	};
	/** Whether the previous token leaves room for a value (a string or a regular expression) to start. */
	const valueMayStart = () => {
		const p = tokens.at(-1);
		if (!p) return true;
		if (p.t === "id") return KEYWORDS.has(p.v);
		if (p.t !== "punct") return false;
		if (p.v === "++" || p.v === "--") return false;
		// `width! / 2`: a `!` that follows a value is TypeScript's, and what comes after it divides.
		if (p.v === "!") {
			const q = tokens.at(-2);
			return !(q && q.end === p.at && (q.t === "id" || q.v === ")" || q.v === "]"));
		}
		return p.v !== ")" && p.v !== "]";
	};
	const newlines = (s) => {
		for (const c of s) if (c === "\n") line++;
	};

	/** The end of a quoted string on this line, or -1. */
	const closing = (quote) => {
		for (let j = i + 1; j < source.length; j++) {
			if (source[j] === "\\") j++;
			else if (source[j] === quote) return j;
			else if (source[j] === "\n") return -1;
		}
		return -1;
	};
	const regexEnd = () => {
		let inClass = false;
		// No expression is this long; unbounded, a long line of `/[` takes forever.
		for (let j = i + 1, stop = Math.min(source.length, i + 5000); j < stop; j++) {
			const c = source[j];
			if (c === "\\") j++;
			else if (c === "\n") return -1;
			else if (c === "[") inClass = true;
			else if (c === "]") inClass = false;
			else if (c === "/" && !inClass) return j;
		}
		return -1;
	};

	/** Reads tokens until the end, or until the `}` that closes a template's `${`. */
	function read(inTemplate) {
		let depth = 0;
		while (i < source.length) {
			const c = source[i];
			if (c === "\n") {
				line++;
				nl = true;
				i++;
				continue;
			}
			if (/\s/.test(c)) {
				i++;
				continue;
			}
			// In JSX, `https://…` and `<p>// …` are text, not comments.
			const before = tokens.at(-1);
			const afterTag = jsx && before?.v === ">" && before.end === i;
			if (afterTag && c === "/" && source[i + 1] === "/") {
				push("punct", "//", i, i + 2);
				i += 2;
				continue;
			}
			if (c === "/" && source[i + 1] === "/" && !(jsx && (source[i - 1] === ":" || afterTag))) {
				let end = source.indexOf("\n", i);
				if (end < 0) end = source.length;
				comments.push({ text: source.slice(i + 2, end), line, endLine: line, alone: code !== line });
				i = end;
				continue;
			}
			if (c === "/" && source[i + 1] === "*") {
				let end = source.indexOf("*/", i + 2);
				if (end < 0) end = source.length;
				const text = source.slice(i + 2, end);
				const from = line;
				const own = code !== line;
				newlines(text);
				comments.push({ text, line: from, endLine: line, alone: own });
				i = end + 2;
				continue;
			}
			if (c === '"' || c === "'") {
				// In JSX, a quote after a word or a tag is text ("Don't"), not the start of a string.
				const p = tokens.at(-1);
				const text = jsx && p && (p.v === ">" || (p.v === "}" && p.end === i) || (!valueMayStart() && p.t !== "punct"));
				const end = text ? -1 : closing(c);
				if (end < 0) {
					push("punct", c, i, i + 1);
					i++;
					continue;
				}
				push("str", unescape(source.slice(i + 1, end)), i, end + 1);
				i = end + 1;
				continue;
			}
			if (c === "`") {
				template();
				continue;
			}
			// In JSX, `</p>`, `/>`, `<p>/path` and the `/` in `{done} / {total}` are not regular expressions.
			const inTag = jsx && (before?.v === "<" || source[i + 1] === ">" || afterTag || (before?.v === "}" && /[\s{]/.test(source[i + 1] ?? "")));
			if (c === "/" && valueMayStart() && !inTag) {
				const end = regexEnd();
				if (end > 0) {
					let j = end + 1;
					while (/[a-z]/.test(source[j] ?? "")) j++;
					push("regex", source.slice(i, j), i, j);
					i = j;
					continue;
				}
			}
			const rest = source.slice(i, i + 200);
			const word = /^[\p{L}_$#][\p{L}\p{N}_$]*/u.exec(rest);
			if (word) {
				// A name longer than the window is read on.
				let j = i + word[0].length;
				while (/[\p{L}\p{N}_$]/u.test(source[j] ?? "")) j++;
				push("id", source.slice(i, j), i, j);
				i = j;
				continue;
			}
			const number = /^(?:\d[\w.]*|\.\d[\w]*)/.exec(rest);
			if (number) {
				push("num", number[0], i, i + number[0].length);
				i += number[0].length;
				continue;
			}
			const op = OPERATORS.find((o) => rest.startsWith(o)) ?? c;
			if (inTemplate) {
				if (op === "{") depth++;
				else if (op === "}") {
					if (!depth) {
						i++;
						return;
					}
					depth--;
				}
			}
			push("punct", op, i, i + op.length);
			i += op.length;
		}
	}

	function template() {
		const token = { t: "str", v: "", line, at: i, end: i, nl, template: true, breaks: [] };
		tokens.push(token);
		nl = false;
		code = line;
		i++;
		let text = "";
		while (i < source.length && source[i] !== "`") {
			if (source[i] === "\\") {
				// A continued line is a line of the source that the text does not have.
				if (source[i + 1] === "\n") {
					token.breaks.push(text.length - 1);
					line++;
				}
				text += unescape(source.slice(i, i + 2));
				i += 2;
			} else if (source[i] === "$" && source[i + 1] === "{") {
				i += 2;
				text += HOLE;
				const from = line;
				// The expression's own tokens follow the template, in parentheses: its strings sit where the template does.
				push("punct", "(", i, i);
				read(true);
				push("punct", ")", i, i);
				for (let n = from; n < line; n++) token.breaks.push(text.length - 1);
			} else {
				if (source[i] === "\n") {
					token.breaks.push(text.length);
					line++;
				}
				text += source[i++];
			}
		}
		i++;
		token.v = text;
		token.end = i;
		code = line;
	}

	read(false);
	return { tokens, comments };
}

/** How many generics a token closes. */
const CLOSES = { ">": 1, ">>": 2, ">>>": 3 };

/** The dotted name that ends just before token `k`: `el.classList.add`. A generic (`querySelector<T>`) is skipped. */
function chainBefore(tokens, k) {
	let j = k - 1;
	if (Object.hasOwn(CLOSES, tokens[j]?.v ?? "")) {
		let depth = 0;
		// A generic is short and within its statement; `a > (b)` is not one.
		for (const stop = Math.max(0, j - 60); j >= stop && tokens[j].v !== ";"; j--) {
			if (Object.hasOwn(CLOSES, tokens[j].v)) depth += CLOSES[tokens[j].v];
			else if (tokens[j].v === "<" && !--depth) break;
		}
		if (depth) return { name: "", before: -1 };
		j--;
	}
	const parts = [];
	while (j >= 0 && tokens[j].t === "id") {
		parts.unshift(tokens[j].v);
		j--;
		if (tokens[j]?.v === "!") j--;
		if (tokens[j]?.v !== "." && tokens[j]?.v !== "?.") break;
		j--;
		while (tokens[j]?.v === "!") j--;
	}
	return { name: parts.join("."), before: j };
}

const last = (chain) => chain?.split(".").at(-1) ?? "";
const STYLE_CALLS = ["setCssStyles", "setCssProps"];
/** Whether what is written inside this frame's brackets is a style object: `style={{…}}`, `setCssStyles({…})`. */
const styleTarget = (f) => last(f.assign) === "style" || f.key === "style" || STYLE_CALLS.includes(last(f.callee));
/** Tokens a line may end or begin with in the middle of an expression. */
const CONTINUES = new Set([".", "?.", "?", ":", "+", "-", "*", "/", "&&", "||", "??", "=", "+=", "(", "[", "{", ",", "=>"]);

/**
 * Walks the tokens. `call(frame, k)` for every `(`, with the frame's `callee` and `isNew`; `value(token, where, k)` for
 * every string and number, where `where` is `{ call, argIndex, args, assign, key, style }`.
 */
export function walk(tokens, { call, value }) {
	const frames = [{ open: "", callee: "", argIndex: 0, args: [], key: null, assign: null, style: false }];
	const where = () => {
		const w = { call: "", argIndex: 0, args: [], assign: null, key: null, style: false };
		for (let n = frames.length - 1; n >= 0; n--) {
			const f = frames[n];
			w.assign ??= f.assign;
			w.key ??= f.key;
			if (f.open === "{" && f.style) w.style = true;
			if (f.callee) {
				w.call = f.callee;
				w.argIndex = f.argIndex;
				w.args = f.args;
				break;
			}
			// An object's property is what the value is; what the object itself is assigned to is not.
			if (f.open === "{" && f.key) break;
		}
		return w;
	};
	for (let k = 0; k < tokens.length; k++) {
		const tok = tokens[k];
		const top = frames.at(-1);
		const prev = tokens[k - 1];
		// Without semicolons, an assignment ends with its line.
		if (tok.nl && top.assign && !CONTINUES.has(prev?.v) && !CONTINUES.has(tok.v)) top.assign = null;
		if (tok.t === "str" || tok.t === "num") {
			// A quoted property name is not a value.
			if (!(top.open === "{" && tokens[k + 1]?.v === ":" && ["{", ","].includes(prev?.v))) {
				const w = where();
				if (top.callee && tok.t === "str") top.args[top.argIndex] ??= tok.v;
				value(tok, w, k);
			}
			continue;
		}
		if (tok.t !== "punct") continue;
		if (tok.v === "(" || tok.v === "[" || tok.v === "{") {
			const chain = tok.v === "(" ? chainBefore(tokens, k) : { name: "", before: -1 };
			const callee = KEYWORDS.has(chain.name) || ["if", "for", "while", "switch", "catch", "function"].includes(chain.name) ? "" : chain.name;
			const frame = {
				open: tok.v, callee, argIndex: 0, args: [], key: null, assign: null,
				isNew: tokens[chain.before]?.v === "new",
				style: styleTarget(top) || (top.style && !top.key && !top.callee),
			};
			frames.push(frame);
			if (callee) call(frame, k);
		} else if (tok.v === ")" || tok.v === "]" || tok.v === "}") {
			if (frames.length > 1) frames.pop();
		} else if (tok.v === ",") {
			top.argIndex++;
			top.key = null;
			top.assign = null;
		} else if (tok.v === ";") {
			top.key = null;
			top.assign = null;
		} else if (tok.v === "=" || tok.v === "+=") {
			const chain = chainBefore(tokens, k);
			// `const name: Type = …` assigns to the name, not to its type.
			const typed = tokens[chain.before]?.v === ":" && ["const", "let", "var"].includes(tokens[chain.before - 2]?.v);
			top.assign = (typed ? tokens[chain.before - 1].v : chain.name) || null;
		} else if (tok.v === ":" && top.open === "{" && !top.key && (prev?.t === "id" || prev?.t === "str") && ["{", ","].includes(tokens[k - 2]?.v)) {
			top.key = prev.v;
		}
	}
}

/** The JSX tags named, as `{ name, line, k }` (`k`: the name's token). A TypeScript generic (`Array<input>`) is not one. */
export function jsxTags(tokens, names) {
	const out = [];
	for (let k = 0; k < tokens.length - 1; k++) {
		const a = tokens[k];
		const b = tokens[k + 1];
		if (a.v !== "<" || b.t !== "id" || b.at !== a.end || !names.includes(b.v)) continue;
		const prev = tokens[k - 1];
		if (prev?.t === "id" && prev.end === a.at && !KEYWORDS.has(prev.v)) continue;
		out.push({ name: b.v, line: a.line, k: k + 1 });
	}
	return out;
}
