#!/usr/bin/env node
// Builds Plugin Studio's `src/docs/docs.js` (in packages/plugin-studio, which Vite builds into Apps/Plugin Studio) from
// the developer guide (docs/dev) and the design-system reference (docs/design-system/README.md), so the app never holds
// hand-copied text, and `src/check/data.js`, the names and tokens the design-system checks know, from the base theme,
// ui-kit.css and STYLING.md. `--check` exits 1 when a generated file is stale (test/plugin-studio.test.mjs runs it).
// Run `node scripts/plugin-studio-docs.mjs` after editing those files, then `pnpm --filter @helenite/plugin-studio build`.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
/** The app's source project; its build is Apps/Plugin Studio. */
export const APP = join(root, "packages/plugin-studio");
export const OUT = join(APP, "src/docs/docs.js");

/** The guides, in reading order. `kind` is what the guide is mostly about: plugin, app or theme. */
export const GUIDES = [
	{ id: "getting-started", file: "docs/dev/getting-started.md", kind: "plugin" },
	{ id: "plugins", file: "docs/dev/plugins.md", kind: "plugin" },
	{ id: "design-system", file: "docs/dev/design-system.md", kind: "plugin" },
	{ id: "parts", file: "docs/design-system/README.md", kind: "plugin" },
	{ id: "vault-apps", file: "docs/dev/vault-apps.md", kind: "app" },
	{ id: "app-database-hosts", file: "docs/dev/app-database-hosts.md", kind: "app" },
	{ id: "panes", file: "docs/dev/panes.md", kind: "plugin" },
	{ id: "themes", file: "docs/dev/themes.md", kind: "theme" },
	{ id: "testing", file: "docs/dev/testing.md", kind: "plugin" },
	{ id: "app-build-workflow", file: "docs/dev/app-build-workflow.md", kind: "app" },
	{ id: "publishing", file: "docs/dev/publishing.md", kind: "plugin" },
	{ id: "code-rules", file: "docs/dev/code-rules.md", kind: "plugin" },
	{ id: "local-llm", file: "docs/dev/local-llm.md", kind: "plugin" },
	{ id: "app-platforms", file: "docs/dev/app-platforms.md", kind: "app" },
];

/** The Design System app's sections (`helenite-app design-system section=<id>`), by id, with their titles. */
export const DS_SECTIONS = {
	buttons: "Buttons", actions: "Standard actions", segmented: "Segmented control", "project-filter": "Project filter", menus: "Menus", modals: "Modals",
	tables: "Tables", states: "States", badges: "Badges and status dots", notices: "Notices", controls: "Form controls",
	tabs: "Tabs and toolbar", status: "Status, counts and chips", avatars: "Avatars", swatches: "Swatches", "qr-code": "QR code",
	"picker-grids": "Icon and colour grids", callouts: "Callouts", cards: "Cards", disclosure: "Disclosure cards", "link-cards": "Link cards, pictures and long text",
	page: "Page spacing", responsive: "Responsive layouts", "master-detail": "List and item", drawer: "Drawer", media: "Posters and media cards", figures: "Figures, ratings and stat tiles", headings: "Section headings",
	month: "Month grid", "frame-dialog": "Frame dialog", popovers: "Popovers", peeks: "Peeks", toc: "Table of contents", "toc-groups": "Contents with groups", breadcrumbs: "Breadcrumbs", "check-lists": "Check lists",
	"choice-lists": "Choice lists", "list-rows": "List rows and groups", "pane-header": "Pane header", composer: "Composer",
	"key-value": "Key-value lists", "code-block": "Code blocks", diff: "Added and removed lines", meters: "Meters", "bar-chart": "Bar chart", "size-box": "Size box", pie: "Pie chart",
	threads: "Comment threads", boards: "Boards", "card-grid": "Card grid", "poster-row": "Poster row", picker: "Picker",
	"calendar-strip": "Calendar strip", "plugin-only": "Plugin-only parts", "copy-text": "Copy to clipboard",
	"secret-prompt": "Secret prompt", "loading-line": "Loading line", "pane-context": "Pane context",
	"watch-format": "Width formats", artwork: "Artwork", "state-variants": "Empty and error variants",
	"table-sort": "Sorting and tree tables", "chart-select": "Clickable bar chart", "chart-target": "Bar chart with a target", "armed-sticky": "Two-click buttons and sticky toolbars",
	omnibox: "Address bar", hero: "Hero", tooltips: "Tooltips",
	"floating-button": "Floating button", "floating-panel": "Floating panel", "floating-peek": "Floating peek", "floating-box": "Floating box",
};

/** A part's name (as `ui.<name>` in a plugin or `<name>` from ui-kit in an app) to the Design System section that shows it. */
export const PARTS = {
	omnibox: "omnibox", floatingButton: "floating-button", floatingBox: "floating-box", sizeBox: "size-box", hero: "hero", tooltip: "tooltips", installTooltips: "tooltips", showTooltip: "tooltips", hideTooltip: "tooltips",
	button: "buttons", action: "actions", STANDARD_ACTIONS: "actions", copyText: "copy-text", segmented: "segmented", projectFilter: "project-filter",
	menu: "menus", moreButton: "menus", menuButton: "menus", splitButton: "menus", confirm: "modals", prompt: "modals", choose: "modals", form: "modals", promptSecret: "secret-prompt",
	dialog: "plugin-only", modal: "modals", table: "tables", emptyState: "states", loadingState: "states", loadingLine: "loading-line", errorState: "states",
	badge: "badges", statusDot: "badges", notice: "notices", field: "controls", textInput: "controls", searchInput: "controls",
	slider: "controls", toggle: "controls", dropdown: "controls", tabs: "tabs", toolbar: "tabs", statusText: "status",
	countBadge: "status", chip: "status", avatar: "avatars", swatch: "swatches", qrCode: "qr-code", pickerGrid: "picker-grids", callout: "callouts",
	card: "cards", disclosure: "disclosure", artwork: "artwork", mediaGrid: "media", mediaCard: "media", figures: "figures",
	rating: "figures", statTiles: "figures", sectionHeading: "headings", monthGrid: "month", frameDialog: "frame-dialog",
	popover: "popovers", peek: "peeks", toc: "toc", breadcrumbs: "breadcrumbs", markdownField: "plugin-only", checkList: "check-lists", choiceList: "choice-lists", listRow: "list-rows", listGroup: "list-rows", linkCard: "link-cards", pictureChoice: "link-cards", clip: "link-cards",
	paneHeader: "pane-header", densityAction: "pane-header", paneContext: "pane-context", watchPane: "pane-context", responsive: "responsive", watchFormat: "watch-format", columnGrid: "responsive", masterDetail: "master-detail", drawer: "drawer", composer: "composer", keyValue: "key-value", codeBlock: "code-block", diff: "diff",
	meter: "meters", barChart: "bar-chart", pie: "pie", pieColor: "pie", thread: "threads", threadText: "threads", chat: "threads", board: "boards", cardGrid: "card-grid",
	posterRow: "poster-row", picker: "picker", calendarStrip: "calendar-strip", settings: "plugin-only",
};

export const slug = (s) => s.toLowerCase().replace(/[`*_]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The Design System links a piece of text names: `{ kind: "section", id }` per part (in order, once) and `{ kind: "tokens" }`. */
export function linksIn(text, { bare = false } = {}) {
	const ids = [];
	const add = (name) => {
		const id = own(PARTS, name) ? PARTS[name] : null;
		if (id && !ids.includes(id)) ids.push(id);
	};
	for (const m of text.matchAll(/\bui\.(settings\b|[A-Za-z_]+)/g)) add(m[1]);
	if (bare) for (const m of text.matchAll(/(?<![\w.$])([A-Za-z_]+)\s*\(/g)) add(m[1]);
	// A part's public class (`.hel-badge`), as theme CSS selects it.
	for (const m of text.matchAll(/\.hel-([a-z]+(?:-[a-z]+)*)/g)) add(m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase()));
	// A part named alone in inline code (`listRow`), the way the guides' prose names them.
	for (const m of text.matchAll(/`([A-Za-z_]+)`/g)) add(m[1]);
	const links = ids.map((id) => ({ kind: "section", id, title: DS_SECTIONS[id] }));
	if (/(^|[^\w-])--(hel-|text-|background-|interactive-|accent-|size-|color-|font-|radius-)[a-z0-9-]*/.test(text)) links.push({ kind: "tokens", title: "Tokens" });
	return links;
}

/** Markdown to blocks: `{ heading, level }`, `{ text }`, `{ list: [text] }`, `{ code, lang }`, `{ table: { head, rows } }`. */
export function blocksOf(md) {
	const lines = md.split("\n");
	const out = [];
	let para = [];
	const flush = () => {
		if (para.length) out.push({ text: para.join(" ") });
		para = [];
	};
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const fence = /^(\s*)(`{3,})(\S*)\s*$/.exec(line);
		if (fence) {
			flush();
			const [, indent, ticks, lang] = fence;
			const code = [];
			for (i++; i < lines.length && !lines[i].trimStart().startsWith(ticks); i++) code.push(lines[i].startsWith(indent) ? lines[i].slice(indent.length) : lines[i]);
			out.push({ code: code.join("\n"), lang: lang || "" });
			continue;
		}
		const h = /^(#{1,6})\s+(.*)$/.exec(line);
		if (h) {
			flush();
			out.push({ heading: h[2].trim(), level: h[1].length });
			continue;
		}
		if (/^\s*\|/.test(line)) {
			flush();
			const rows = [];
			for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(splitRow(lines[i]));
			i--;
			const [head, sep, ...rest] = rows;
			out.push({ table: { head, rows: sep && sep.every((c) => /^:?-+:?$/.test(c)) ? rest : [sep, ...rest].filter(Boolean) } });
			continue;
		}
		const item = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(line);
		if (item) {
			flush();
			const items = [item[1]];
			for (i++; i < lines.length; i++) {
				const next = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
				if (next) items.push(next[1]);
				else if (/^\s{2,}\S/.test(lines[i]) && !/^\s*`{3}/.test(lines[i])) items[items.length - 1] += ` ${lines[i].trim()}`;
				else break;
			}
			i--;
			out.push({ list: items });
			continue;
		}
		if (!line.trim()) flush();
		else para.push(line.trim());
	}
	flush();
	return out;
}

function splitRow(line) {
	const cells = [];
	let cur = "";
	let tick = false;
	const s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
	for (let i = 0; i < s.length; i++) {
		const ch = s[i];
		if (ch === "`") tick = !tick;
		if (ch === "\\" && s[i + 1] === "|") {
			cur += "|";
			i++;
		} else if (ch === "|" && !tick) {
			cells.push(cur.trim());
			cur = "";
		} else cur += ch;
	}
	cells.push(cur.trim());
	return cells;
}

/** One guide: its title (the `#` heading) and its `##` sections, each with blocks, the parts it names, and examples. */
export function guideOf({ id, file, kind }, md) {
	const blocks = blocksOf(md);
	const title = blocks.find((b) => b.level === 1)?.heading ?? id;
	const sections = [];
	let cur = { id: "intro", title: "Overview", level: 2, blocks: [] };
	for (const b of blocks) {
		if (b.level === 1) continue;
		if (b.level === 2 || b.level === 3) {
			if (cur.blocks.length) sections.push(cur);
			cur = { id: slug(b.heading), title: b.heading, level: b.level, blocks: [] };
		} else cur.blocks.push(b);
	}
	if (cur.blocks.length) sections.push(cur);
	const seen = new Set();
	for (const s of sections) {
		while (seen.has(s.id)) s.id += "-2";
		seen.add(s.id);
		const prose = s.blocks.map((b) => b.text ?? b.list?.join(" ") ?? b.heading ?? b.table?.rows.flat().join(" ") ?? b.code ?? "").join("\n");
		s.links = linksIn(prose, { bare: kind === "app" });
	}
	return { id, title, file, kind, sections };
}

/** Every snippet that uses a design-system part or token, with where it comes from and what it links to. */
export function examplesOf(guides) {
	const out = [];
	for (const g of guides) {
		for (const s of g.sections) {
			let sub = null;
			for (const b of s.blocks) {
				if (b.heading) sub = b.heading;
				if (b.code == null || !/^(ts|js|javascript|typescript|css|yaml|)$/.test(b.lang)) continue;
				const kind = b.lang === "css" ? "theme" : isApp(g, s, b.code) ? "app" : g.kind === "theme" ? "theme" : "plugin";
				const links = linksIn(b.code, { bare: kind === "app" });
				if (!links.length) continue;
				const title = (sub ?? s.title).replace(/`/g, "");
				let id = slug(`${g.id}-${s.id}-${title}`);
				while (out.some((e) => e.id === id)) id += "-2";
				out.push({ id, title, kind, lang: b.lang || "ts", code: b.code, guide: g.id, guideTitle: g.title, section: s.id, links });
				const app = kind === "plugin" ? forApp(b.code) : null;
				if (app) out.push({ ...out[out.length - 1], id: `${id}-app`, kind: "app", lang: "js", code: app, derived: true });
			}
		}
	}
	return out;
}

/** Parts that draw into the page take the same options in a vault app: `ui.x(` becomes `x(` imported from the app's ui-kit.js. */
const PAGE_PARTS = new Set(Object.keys(PARTS).filter((n) => !["dialog", "markdownField", "settings", "confirm", "prompt", "choose", "form", "modal", "menu", "notice", "action", "STANDARD_ACTIONS", "copyText", "moreButton", "menuButton"].includes(n)));
export function forApp(code) {
	if (/\bapp\b|\bthis\./.test(code)) return null; // needs the plugin's app, or lives in a plugin class
	const names = [...new Set([...code.matchAll(/\bui\.([A-Za-z_]+)/g)].map((m) => m[1]))];
	if (!names.length || !names.every((n) => PAGE_PARTS.has(n))) return null;
	const body = code
		.replace(/^import .* from ['"]helenite['"];?\n+/m, "")
		.replace(/\bui\.([A-Za-z_]+)/g, "$1").replace(/(\w+)<[A-Z]\w*>\(/g, "$1(");
	return `import { ${names.join(", ")} } from "./ui-kit.js";\n\n${body}`;
}

const isApp = (g, s, code) => g.kind === "app" || s.id === "vault-apps" || /ui-kit|setBridge\(|\bapi\.(vault|ui|store|workspace|view)\b/.test(code);

export function render() {
	const guides = GUIDES.map((g) => guideOf(g, readFileSync(join(root, g.file), "utf8")));
	const examples = examplesOf(guides);
	return [
		"// Generated by scripts/plugin-studio-docs.mjs from docs/dev and docs/design-system/README.md. Do not edit:",
		"// change the docs and run `node scripts/plugin-studio-docs.mjs` (a test fails while this file is stale).",
		`export const GUIDES = ${JSON.stringify(guides, null, "\t")};`,
		`export const EXAMPLES = ${JSON.stringify(examples, null, "\t")};`,
		`export const DS_SECTIONS = ${JSON.stringify(DS_SECTIONS, null, "\t")};`,
		"",
	].join("\n");
}

const THEME = "packages/base-theme/css";

/**
 * What the design-system checks know: every `hel-` class and `--hel-` variable the base theme and ui-kit.css define or
 * STYLING.md names (a name it ends with `*` covers all that begin so), and the px and weight values that have a token.
 */
export function designNames() {
	const read = (file) => readFileSync(join(root, file), "utf8");
	// Comments define nothing: "--hel-table-*" in one is not a variable (as helenite's STYLING.md test reads them).
	const css = [...readdirSync(join(root, THEME)).sort().map((f) => `${THEME}/${f}`), "packages/ui-kit/src/ui-kit.css"]
		.map(read).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
	const classes = new Set([...css.matchAll(/\.(hel-[a-z0-9-]+)/g)].map((m) => m[1]));
	const variables = new Set(css.match(/--hel-[a-z0-9-]+/g));
	const prefixes = new Set();
	for (const [, span] of read("docs/design-system/STYLING.md").matchAll(/`([^`\n]+)`/g)) {
		for (const [, name, star] of span.matchAll(/(?<![\w-])((?:--)?hel-[a-z0-9-]*)(\*?)/g)) {
			// "hel-<part>" names a pattern, and "hel-*" would let any name pass.
			if (star) {
				if (/^(--)?hel-./.test(name)) prefixes.add(name);
			} else if (!name.endsWith("-")) (name.startsWith("--") ? variables : classes).add(name);
		}
	}
	const theme = read(`${THEME}/01-variables.css`);
	/** value -> token, the first declared winning. */
	const tokens = (re) => {
		const out = {};
		for (const [, token, value] of theme.matchAll(re)) out[value] ??= token;
		return out;
	};
	const sorted = (set) => [...set].sort();
	return {
		CLASSES: sorted(classes),
		VARIABLES: sorted(variables),
		PREFIXES: sorted(prefixes),
		TOKENS: {
			// The 4px grid before the 2px one: 4px is --size-4-1.
			size: { ...tokens(/(--size-2-\d+):\s*(\d+px);/g), ...tokens(/(--size-4-\d+):\s*(\d+px);/g) },
			radius: tokens(/(--radius-[a-z]+):\s*(\d+px);/g),
			fontSize: tokens(/(--font-ui-[a-z]+):\s*(\d+px);/g),
			weight: tokens(/(--font-[a-z]+):\s*([1-9]00);/g),
		},
		PARTS,
	};
}

export function renderData() {
	return [
		"// Generated by scripts/plugin-studio-docs.mjs from the base theme, ui-kit.css and STYLING.md. Do not edit:",
		"// change those files and run `node scripts/plugin-studio-docs.mjs` (a test fails while this file is stale).",
		...Object.entries(designNames()).map(([name, value]) => `export const ${name} = ${JSON.stringify(value, null, "\t")};`),
		"",
	].join("\n");
}

/** The generated files, by path inside the app's source project. */
export async function outputs() {
	return { "src/docs/docs.js": render(), "src/check/data.js": renderData() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const files = await outputs();
	const check = process.argv.includes("--check");
	let stale = false;
	for (const [name, text] of Object.entries(files)) {
		const file = join(APP, name);
		if (!check) {
			writeFileSync(file, text);
			console.log(`wrote ${file}`);
			continue;
		}
		let old = "";
		try {
			old = readFileSync(file, "utf8");
		} catch {}
		if (old !== text) {
			console.error(`packages/plugin-studio/${name} is stale: run node scripts/plugin-studio-docs.mjs`);
			stale = true;
		}
	}
	if (stale) process.exit(1);
}
