// What drifts from the design system, and what to use instead. Each function returns `{ rule, message, use }` findings
// without a place; index.js gives them their file and line. `use` is `{ text, ds }`, where `ds` is the Design System
// app's page: `{ page: "components", section }` or `{ page: "tokens" }`.
import { CLASSES, PARTS, PREFIXES, TOKENS, VARIABLES } from "./data.js";
import { ownNames, subject } from "./css.js";

export const RULES = ["colour", "spacing", "radius", "font", "control", "restyle", "window-width", "unknown", "root-var", "part-colour", "obsidian-class", "back", "tooltip", "ignore"];

/** Overriding variables is a theme's job: only these are checked in one. */
export const THEME_RULES = ["unknown", "root-var", "part-colour", "obsidian-class"];

const TOKENS_PAGE = { page: "tokens" };
const sectionPage = (section) => ({ page: "components", section });
const finding = (rule, message, text, ds = TOKENS_PAGE) => ({ rule, message, use: { text, ds } });
const unique = (list) => [...new Set(list)];

// ---- parts ----

/** Every Design System section a finding can point at (the test checks each exists). */
export const PART_SECTIONS = unique([...Object.values(PARTS).filter((s) => s !== "plugin-only"), "plugin-only"]);

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const OTHER_CLASSES = { input: "controls", select: "controls", search: "controls", segment: "segmented", tab: "tabs", modal: "modals", option: "picker", cal: "calendar-strip", cards: "card-grid", stat: "figures", stats: "figures", month: "month", poster: "poster-row", art: "media", kv: "key-value", error: "states", empty: "states", loading: "states", spinner: "states", progress: "states", check: "check-lists", choice: "choice-lists", thread: "threads", chat: "threads", heading: "headings", subpage: "plugin-only", section: "plugin-only", "summary-row": "plugin-only", "settings-card": "plugin-only", "scope-bar": "plugin-only", "vault-scope": "plugin-only" };

/** The section that shows the part a `hel-` class belongs to: `hel-list-row-title` is a part of list rows. */
export function sectionOfClass(name) {
	const words = name.replace(/^hel-/, "").split("-");
	for (let n = words.length; n > 0; n--) {
		const key = words.slice(0, n).join("-");
		const own = Object.hasOwn(PARTS, camel(key)) ? PARTS[camel(key)] : null;
		const other = Object.hasOwn(OTHER_CLASSES, key) ? OTHER_CLASSES[key] : null;
		if (other ?? own) return other ?? own;
	}
	return null;
}

/** A part as a plugin or a vault app names it. */
function named(name, kind, options = "") {
	const o = options && `(${options})`;
	if (kind === "plugin") return `ui.${name}${o}`;
	if (kind === "app") return `${name}${o} from ./ui-kit.js`;
	return `ui.${name}${o} in a plugin, ${name} from ./ui-kit.js in a vault app`;
}
const part = (name, kind, options) => ({ text: `Use ${named(name, kind, options)}`, ds: sectionPage(PARTS[name]) });
function modal(kind, name) {
	const app = "api.ui.modal(…), or frameDialog from ./ui-kit.js";
	if (kind === "app") return { text: `Use ${app}`, ds: sectionPage("frame-dialog") };
	const plugin = `ui.${name}(…)`;
	return { text: kind === "plugin" ? `Use ${plugin}` : `Use ${plugin} in a plugin; ${app} in a vault app`, ds: sectionPage(PARTS[name]) };
}

export const CONTROLS = ["button", "input", "select", "textarea", "table", "dialog"];
const INPUTS = { checkbox: ["toggle", "checkList"], radio: ["choiceList"], range: ["slider"], search: ["searchInput"], button: ["button"], submit: ["button"], reset: ["button"] };
/** Input types no part draws. */
const NO_PART = ["file", "hidden", "color", "date", "datetime-local", "time", "month", "week", "image"];

/** A `<tag>` made by hand (`type`: an input's, when the code says it), or null when no part covers it. */
export function control(tag, kind, type) {
	let use;
	if (tag === "input") {
		if (NO_PART.includes(type)) return null;
		const [name, also] = INPUTS[type] ?? ["textInput"];
		use = part(name, kind, type === "number" ? '{ type: "number" }' : type === "password" ? "{ secret: true }" : "");
		if (also) use.text += `, or ${also}`;
	} else if (tag === "select") use = part("dropdown", kind);
	else if (tag === "textarea") use = part("textInput", kind, "{ multiline: true }");
	else if (tag === "dialog") use = modal(kind, "dialog");
	else use = part(tag, kind);
	const what = `${type && tag === "input" ? `${type} ` : ""}${tag}`;
	return finding("control", `${/^[aeiou]/i.test(what) ? "An" : "A"} ${what} element built by hand`, use.text, use.ds);
}

/** `new Notice`, `window.confirm`, `window.prompt` and `window.alert`. */
export function dialogCall(name, kind) {
	if (name === "Notice" || name === "alert") {
		const use = part("notice", kind);
		return finding("control", name === "Notice" ? "new Notice() draws a notice by hand" : "window.alert() is the browser's own dialog", use.text, use.ds);
	}
	const use = modal(kind, name);
	return finding("control", `window.${name}() is the browser's own dialog`, use.text, use.ds);
}

// ---- values ----

const NAMED = new Set(("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen").split(" "));
const HUES = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];
const COLOUR_NAME = /colou?r|background|(?<![a-z])bg(?![a-z])|shadow|border|ring|fill|accent|tint/i;
const COLOUR_PROP = /^(color$|background|border|outline|box-shadow$|text-shadow$|fill$|stroke$|caret-color$|accent-color$|text-decoration|text-emphasis|column-rule|scrollbar-color$|filter$|backdrop-filter$|stop-color$|flood-color$|lighting-color$|-webkit-)/;
const FUNCTION = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;
/** A string that is nothing but a colour. */
const WHOLE = /^\s*(?:#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.][\d.%,\s/a-z+-]*\))\s*$/i;

/** A value without its strings and addresses. (No alternation inside the repeat: a font in a string is megabytes.) */
const bare = (value) => value.replace(/"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'/g, '""').replace(/url\([^)]*\)/gi, "url()");

/** Where the parenthesis opened at `open` closes. */
function matching(s, open) {
	let depth = 0;
	for (let i = open; i < s.length; i++) {
		if (s[i] === "(") depth++;
		else if (s[i] === ")" && !--depth) return i;
	}
	return s.length - 1;
}

/** `var(…)` and its fallback, which a token may have, replaced by `$`. */
function withoutVars(value) {
	let out = value;
	for (let at = out.search(/var\(/i); at >= 0; at = out.search(/var\(/i)) out = `${out.slice(0, at)}$${out.slice(matching(out, at + 3) + 1)}`;
	return out;
}

/** The literal colours a value holds. */
export function literalColours(prop, value) {
	let s = bare(value);
	const found = [];
	// A colour function over a variable (`rgb(var(--color-red-rgb))`) is a token's use.
	FUNCTION.lastIndex = 0;
	for (let m = FUNCTION.exec(s); m; m = FUNCTION.exec(s)) {
		const end = matching(s, m.index + m[0].length - 1);
		const call = s.slice(m.index, end + 1);
		if (!/var\(/i.test(call) && !call.includes("\u0000") && !call.includes("__x__")) found.push(call);
		s = `${s.slice(0, m.index)} ${s.slice(end + 1)}`;
		FUNCTION.lastIndex = m.index;
	}
	s = withoutVars(s);
	found.push(...(s.match(HEX) ?? []));
	// A custom property may hold any word: a colour's name counts when it is the whole value, or its own name says colour.
	if (prop.startsWith("--") ? NAMED.has(s.trim().toLowerCase()) || COLOUR_NAME.test(prop) : COLOUR_PROP.test(prop)) {
		for (const m of s.matchAll(/(?<![\w-])[a-z]+(?![\w(-])/gi)) if (NAMED.has(m[0].toLowerCase())) found.push(m[0]);
	}
	return found;
}

export const isColourString = (s) => WHOLE.test(s);

/** A saturated colour's nearest theme hue, or null for a grey, black or white. */
function hueOf(literal) {
	const l = literal.trim().toLowerCase();
	if (HUES.includes(l)) return l;
	let h, s, light;
	const hex = /^#([0-9a-f]+)$/.exec(l)?.[1];
	const nums = l.match(/[\d.]+/g)?.map(Number);
	if (l.startsWith("hsl") && nums) [h, s, light] = [nums[0], nums[1] / 100, nums[2] / 100];
	else {
		let rgb = null;
		if (hex) rgb = (hex.length < 6 ? [...hex.slice(0, 3)].map((c) => c + c) : [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6)]).map((c) => parseInt(c, 16));
		else if (l.startsWith("rgb") && nums) rgb = nums.slice(0, 3);
		if (!rgb || rgb.length < 3) return null;
		const [r, g, b] = rgb.map((c) => c / 255);
		const max = Math.max(r, g, b);
		const d = max - Math.min(r, g, b);
		light = max - d / 2;
		s = d ? d / (1 - Math.abs(2 * light - 1)) : 0;
		h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
		h *= 60;
	}
	if (!(s > 0.35 && light > 0.15 && light < 0.9)) return null;
	const edges = [[15, "red"], [40, "orange"], [70, "yellow"], [165, "green"], [200, "cyan"], [255, "blue"], [300, "purple"], [345, "pink"], [361, "red"]];
	return edges.find(([to]) => h < to)?.[1] ?? null;
}

function colourUse(prop, literal) {
	if (/shadow|filter/.test(prop)) return "Use var(--shadow-s) or var(--shadow-l), or var(--hel-ring) for a control's edge";
	const hue = hueOf(literal);
	if (hue) return `Use var(--color-${hue})`;
	if (/background/.test(prop)) return "Use var(--background-primary), var(--background-secondary) or var(--background-modifier-hover)";
	if (/border|outline|column-rule/.test(prop)) return "Use var(--background-modifier-border)";
	if (/^(color|fill|stroke|caret-color)$|^text-|^-webkit-text/.test(prop)) return "Use var(--text-normal), var(--text-muted) or var(--text-on-accent)";
	return "Use a theme variable: --text-*, --background-* or --color-*";
}

const SPACING = /^(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(grid-)?((row|column)-)?gap$/;
const RADIUS = /^border(-(top|bottom|start|end)(-(left|right|start|end))?)?-radius$/;
const KEYWORD = /^(inherit|initial|unset|revert|revert-layer)$/i;
const GENERIC = /(?<![\w-])(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|-apple-system|BlinkMacSystemFont|Arial|Helvetica|Inter|Menlo|Monaco|Consolas|Courier|Georgia|Verdana|Roboto)(?![\w-])|["']/i;

const px = (value) => [...value.matchAll(/(?<![\w.#])(-?)(\d*\.?\d+)px(?![\w-])/g)].map((m) => ({ minus: m[1] === "-", size: `${Number(m[2])}px`, raw: m[0] }));

/** `8px` values that a token holds, as one finding. */
function scaled(rule, what, prop, value, tokens) {
	const hits = px(withoutVars(bare(value))).filter((h) => Object.hasOwn(tokens, h.size));
	if (!hits.length) return null;
	const use = unique(hits.map((h) => (h.minus ? `calc(-1 * var(${tokens[h.size]}))` : `var(${tokens[h.size]})`)));
	return finding(rule, `${prop}: ${value} hard-codes ${what}`, `Use ${use.join(", ")}`);
}

const familyUse = (text) => (/mono|menlo|monaco|consolas|courier/i.test(text) ? "var(--font-monospace)" : "var(--font-interface) (var(--font-text) for note text)");

function font(prop, value) {
	const plain = bare(value);
	const wrong = [];
	const use = [];
	const weight = (v) => {
		if (v && Object.hasOwn(TOKENS.weight, v)) {
			wrong.push("the weight");
			use.push(`var(${TOKENS.weight[v]})`);
		}
	};
	const size = (v) => {
		if (v && Object.hasOwn(TOKENS.fontSize, v)) {
			wrong.push("the size");
			use.push(`var(${TOKENS.fontSize[v]})`);
		}
	};
	const family = (text) => {
		wrong.push("the family");
		use.push(familyUse(text));
	};
	if (prop === "font-weight") weight(value.trim());
	else if (prop === "font-size") size(value.trim());
	else if (prop === "font-family") {
		if (!/var\(|__x__/i.test(value) && !KEYWORD.test(value.trim())) family(value);
	} else if (prop === "font") {
		if (KEYWORD.test(value.trim())) return null;
		const rest = withoutVars(plain);
		weight(/(?<![\w.-])[1-9]00(?![\w.%-])/.exec(rest)?.[0]);
		const sized = /(?<![\w.])(\d*\.?\d+(?:px|em|rem|%|pt))(\s*\/\s*[\w.$%]+)?/.exec(rest);
		size(sized?.[1]);
		const after = sized ? rest.slice(sized.index + sized[0].length) : rest;
		if (sized ? /[a-z"']/i.test(after) : GENERIC.test(rest)) family(value);
	} else return null;
	if (!wrong.length) return null;
	return finding("font", `${prop}: ${value} hard-codes ${wrong.join(", ").replace(/, ([^,]*)$/, " and $1")}`, `Use ${use.join(", ")}`);
}

/** The value rules, for a declaration in a stylesheet or an inline style. */
export function declaration(prop, value) {
	const out = [];
	const colours = literalColours(prop, value);
	if (colours.length) out.push(finding("colour", `${prop}: ${value} hard-codes ${unique(colours).join(", ")}`, unique(colours.map((c) => colourUse(prop, c))).join("; ")));
	if (SPACING.test(prop)) out.push(scaled("spacing", "spacing", prop, value, TOKENS.size));
	if (RADIUS.test(prop)) out.push(scaled("radius", "a radius", prop, value, TOKENS.radius));
	out.push(font(prop, value));
	return out.filter(Boolean);
}

/** A string in code that is a colour and nothing else. */
export function colourString(s) {
	return finding("colour", `"${s.trim()}" hard-codes a colour`, colourUse("", s));
}

// ---- names ----

const KNOWN_CLASSES = new Set(CLASSES);
const KNOWN_VARIABLES = new Set(VARIABLES);
const prefixed = (name) => PREFIXES.some((p) => name.startsWith(p));

function distance(a, b) {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return row[b.length];
}
/** The known name nearest to one, and whether it is near enough to be a slip of the keys. */
function closest(name, list) {
	let best = list[0];
	let far = Infinity;
	for (const other of list) {
		const d = distance(name, other);
		if (d < far) [best, far] = [other, d];
	}
	return { name: best, near: far <= Math.max(2, Math.floor(name.length / 4)) };
}
const suggest = ({ name, near }, dot) => (near ? `Did you mean ${dot}${name}?` : `The closest name is ${dot}${name}.`);

export function unknownClass(name) {
	if (KNOWN_CLASSES.has(name) || prefixed(name)) return null;
	const other = closest(name, CLASSES);
	const section = other.near ? sectionOfClass(other.name) : null;
	return finding("unknown", `.${name} is not a design-system class`, `${suggest(other, ".")} Name your own classes without hel-`, section ? sectionPage(section) : TOKENS_PAGE);
}

export function unknownVariable(name) {
	if (KNOWN_VARIABLES.has(name) || prefixed(name)) return null;
	return finding("unknown", `${name} is not a design-system variable`, `${suggest(closest(name, VARIABLES), "")} Name your own variables without --hel-`);
}

// ---- rules of a stylesheet ----

/** Properties that set a part's look. Layout (margin, flex, grid, gap, width, order, display) is the author's. */
const LOOK = /^(color|background|border(?!-(collapse|spacing))|outline|box-shadow|text-shadow|font|padding|(min-|max-)?height$|fill$|stroke)/;
const helClasses = (compound) => [...ownNames(compound).matchAll(/\.(hel-[a-z0-9-]+)/gi)].map((m) => m[1]);
const BARE_SECTIONS = { button: "buttons", input: "controls", select: "controls", textarea: "controls", table: "tables", dialog: "modals" };
/** The control a compound selects by its element alone (`button:hover`, `input[type=text]`). */
function bareControl(compound) {
	if (/[.#]/.test(ownNames(compound))) return null;
	const tag = /^[a-z]+/i.exec(compound)?.[0].toLowerCase();
	return CONTROLS.includes(tag) ? tag : null;
}

/** A plugin's or app's rule that changes how a part or a control looks. */
export function restyle(rule) {
	const look = unique(rule.decls.filter((d) => LOOK.test(d.prop)).map((d) => d.prop));
	if (!look.length) return null;
	for (const selector of rule.selectors) {
		const compound = subject(selector);
		const [cls] = helClasses(compound);
		const tag = cls ? null : bareControl(compound);
		if (!cls && !tag) continue;
		const section = cls ? sectionOfClass(cls) : BARE_SECTIONS[tag];
		return finding(
			"restyle",
			`${cls ? compound : `Every ${tag}`} is restyled (${look.join(", ")})`,
			"Use the part's own option or a --hel-* variable; a look no part has belongs in the design system",
			section ? sectionPage(section) : TOKENS_PAGE,
		);
	}
	return null;
}

/** A `@media` query on the window's width: a panel is resized without the window changing. Null for other at-rules. */
export function windowQuery(at) {
	if (!/^@media\b/i.test(at) || !/(?<![\w-])(?:(?:min|max)-)?(?:device-)?width(?![\w-])/i.test(at)) return null;
	return finding(
		"window-width",
		"A @media query on the window's width does not follow the panel the view is in",
		"Use a container query (@container) on an element with container-type: inline-size, or ui.responsive or ui.columnGrid",
		sectionPage("responsive"),
	);
}

/** What a theme may get wrong: it may set any variable, but not these. Findings carry the line they are on. */
export function themeRule(rule) {
	const out = [];
	const at = (line, f) => out.push({ ...f, line });
	const root = rule.selectors.some((s) => /:root(?![\w-])/.test(s));
	const compounds = rule.selectors.map(subject);
	const partClass = compounds.flatMap(helClasses)[0];
	for (const d of rule.decls) {
		if (root && d.prop.startsWith("--hel-")) at(d.line, finding("root-var", `${d.prop} on :root resolves to nothing: the theme's colours are defined on body`, "Declare it on body, or under .theme-light and .theme-dark"));
		if (partClass && !d.prop.startsWith("--")) {
			const colours = literalColours(d.prop, d.value);
			if (colours.length) {
				const section = sectionOfClass(partClass);
				at(d.line, finding("part-colour", `.${partClass} is given a literal colour (${colours.join(", ")})`, "Set a variable under .theme-light and .theme-dark, and use it here", section ? sectionPage(section) : TOKENS_PAGE));
			}
		}
	}
	// Only where the class is written (not again in each block nested under it), and once says enough.
	const written = /\.(mod-cta|mod-warning)(?![\w-])/;
	for (const [n, compound] of compounds.entries()) {
		const mod = written.exec(ownNames(compound))?.[1];
		if (!mod || helClasses(compound).length || !rule.own.some((s) => written.test(s) || rule.selectors.length !== rule.own.length && written.test(rule.selectors[n]) && !s.includes("&"))) continue;
		at(rule.line, finding("obsidian-class", `.${mod} alone matches every Obsidian button, not only the design system's`, `Select .hel-button.${mod}`, sectionPage("buttons")));
		break;
	}
	return out;
}
