// The `projects` rule: a project shows which projects it covers with the design system's parts, not a switch of its own
// ("Projects" in rules/build-rules.md). Found:
//   - a segmented control or dropdown whose options are the old words: "All vaults", or two of "You", "Yours", "This
//     vault", "This project", "All projects"… Read from option lists (`{ value, text }`), `addOption` and `addOptions`.
//     One such word among others is not a switch ("You" and "Agent"; "This vault" and "This folder"), and neither is a
//     choice list, whose options have a `detail`: it asks a question once.
//   - a toggle named with one of them: `toggle(el, { label: "All projects" })`, `setName("This vault").addToggle(…)`
//   - `ui.settings.scopeBar`, which draws nothing any more
// Anything else is kept with `hel-ignore projects: <reason>`.

// hel-ignore words: the old words, to find them by.
const OWNER = new Set(["you", "yours", "your settings", "vault defaults"]);
// hel-ignore words: the old words, to find them by.
const HERE = new Set(["this vault", "this project", "this vault only", "this project only", "only this vault", "only this project"]);
// hel-ignore words: the old words, to find them by.
const ALL = new Set(["all vaults", "every vault", "all projects", "every project", "everywhere"]);
/** Words that say it alone, whatever the other options are. */
// hel-ignore words: the old words, to find them by.
const ALONE = new Set(["all vaults", "every vault", "vault defaults"]);

const wordOf = (text) => {
	const s = text.trim().toLowerCase();
	return OWNER.has(s) || HERE.has(s) || ALL.has(s) ? s : null;
};

const FILTER = { page: "components", section: "project-filter" };
const SETTINGS = { page: "components", section: "plugin-only" };
const filterName = (kind) => (kind === "plugin" ? "ui.projectFilter" : kind === "app" ? "projectFilter from ./ui-kit.js" : "ui.projectFilter in a plugin, projectFilter from ./ui-kit.js in a project app");
const ONLY_HERE = "for a setting one project may change, declare it in the manifest's helenite.settings and Helenite draws the icon (ui.settings.onlyHere on a row of your own)";

function use(words, kind) {
	const has = (set) => words.some((w) => set.has(w));
	const filter = `${filterName(kind)} for which projects a page shows`;
	// An app has no settings rows and no access row: those parts are a plugin's.
	if (kind === "app") return { text: `Use ${filter}`, ds: FILTER };
	if (has(OWNER)) return { text: `Draw no switch: ${ONLY_HERE}. Use ${filter}`, ds: SETTINGS };
	if (!has(HERE)) return { text: `Use ui.settings.vaultScope for which projects may use something, or ${filter}`, ds: SETTINGS };
	return { text: `Use ${filter}; ${ONLY_HERE}`, ds: FILTER };
}
const quoted = (words) => words.map((w) => `"${w}"`).join(" and ");

const SCOPE_BAR = {
	rule: "projects",
	message: "ui.settings.scopeBar is retired and draws nothing",
	use: { text: `Take it out: ${ONLY_HERE}`, ds: SETTINGS },
};

/** The option texts of each list, as `{ words: [{ word, text, line }], keys }`. */
function optionGroups(tokens) {
	const groups = new Map();
	const add = (frame, tok) => {
		if (!groups.has(frame)) groups.set(frame, []);
		groups.get(frame).push(tok);
	};
	const stack = [{ open: "", callee: "", key: null, arg: 0, keys: new Set() }];
	for (let k = 0; k < tokens.length; k++) {
		const tok = tokens[k];
		const top = stack.at(-1);
		const parent = stack.at(-2);
		const before = tokens[k - 1]?.v;
		const after = tokens[k + 1]?.v;
		const named = top.open === "{" && (before === "{" || before === ",") && (tok.t === "id" || tok.t === "str");
		if (named && [":", ",", "}"].includes(after)) {
			top.key = tok.v;
			if (parent?.open === "[") parent.keys.add(tok.v);
			continue;
		}
		if (tok.t === "str") {
			if (top.open === "{" && top.key === "text" && parent?.open === "[") add(parent, tok);
			else if (top.open === "{" && top.key && parent?.callee === "addOptions") add(top, tok);
			else if (top.callee === "addOption" && top.arg === 1) add(parent, tok);
			else if (top.open === "[") {
				// `options: ["You", "This project"].map(…)`, or pairs of a value and its text.
				let n = stack.length - 1;
				while (stack[n].open === "[") n--;
				if (stack[n].open === "{" && stack[n].key === "options") add(stack[n + 1], tok);
			}
			continue;
		}
		if (tok.t !== "punct") continue;
		if (tok.v === "(" || tok.v === "[" || tok.v === "{") {
			const callee = tok.v === "(" && tokens[k - 1]?.t === "id" ? before : "";
			stack.push({ open: tok.v, callee, key: null, arg: 0, keys: new Set() });
		} else if (tok.v === ")" || tok.v === "]" || tok.v === "}") {
			if (stack.length > 1) stack.pop();
		} else if (tok.v === ",") {
			top.arg++;
			top.key = null;
		}
	}
	// An option list's objects have a value; one with details is a choice list (see above).
	return [...groups].filter(([f]) => !f.keys.has("detail") && (!f.keys.has("text") || f.keys.has("value"))).map(([, texts]) => texts);
}

/** The name a toggle is given, as a token: its `label`, or its settings row's `setName`. `k` is the call's name. */
function toggleName(tokens, k) {
	if (tokens[k].v === "toggle") {
		let depth = 0;
		for (let i = k + 1; i < tokens.length; i++) {
			const { v } = tokens[i];
			if (["(", "[", "{"].includes(v)) depth++;
			else if ([")", "]", "}"].includes(v) && !--depth) return null;
			if (depth === 2 && v === "label" && tokens[i + 1]?.v === ":" && tokens[i + 2]?.t === "str") return tokens[i + 2];
		}
		return null;
	}
	// Back along `new Setting(el).setName("…").setDesc("…").addToggle`.
	let depth = 0;
	for (let i = k - 1; i > 0; i--) {
		const { v, t } = tokens[i];
		if (t === "punct" && [")", "]", "}"].includes(v)) depth++;
		else if (t === "punct" && ["(", "[", "{"].includes(v) && --depth < 0) return null;
		if (depth) continue;
		if (v === ";") return null;
		if (v === "setName" && tokens[i + 1]?.v === "(") return tokens[i + 2]?.t === "str" ? tokens[i + 2] : null;
		// A statement that ended with its line.
		if (tokens[i].nl && v !== ".") return null;
	}
	return null;
}

/** `add(line, finding)` for each switch of its own a source draws. */
export function projectSwitches(tokens, kind, add) {
	for (const texts of optionGroups(tokens)) {
		const found = texts.filter((t) => wordOf(t.v));
		const words = [...new Set(found.map((t) => wordOf(t.v)))];
		const switches = words.length > 1 || words.some((w) => ALONE.has(w));
		if (switches) add(found[0].line, { rule: "projects", message: `A switch between projects built by hand: ${quoted([...new Set(found.map((t) => t.v.trim()))])}`, use: use(words, kind) });
	}
	for (let k = 0; k < tokens.length - 1; k++) {
		const { v, t, line } = tokens[k];
		if (t !== "id") continue;
		const called = ["(", "?."].includes(tokens[k + 1].v);
		if (v === "scopeBar" && called && tokens[k - 2]?.v === "settings") add(line, SCOPE_BAR);
		if (!called || (v !== "toggle" && v !== "addToggle")) continue;
		const name = toggleName(tokens, k);
		const word = name && wordOf(name.v);
		if (word && !OWNER.has(word)) add(name.line, { rule: "projects", message: `A toggle named "${name.v.trim()}" is a switch between projects built by hand`, use: use([word], kind) });
	}
}
