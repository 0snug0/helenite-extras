#!/usr/bin/env node
// Builds the generated files of `Apps/Design System`:
//
//   sections.js      the demos: the app repository's Settings gallery (plugins/core-settings/src/gallery), adapted for a
//                    frame by design-system-app/frame.mjs, plus the demos in design-system-app/demos
//   vendor/ui-kit.js @helenite/ui-kit as one module
//   ui-kit.css       ui-kit's stylesheet, copied
//
// The gallery lives in the app repository, so sections.js is rebuilt only where that is at hand: this checkout mounted at
// extras/ in the app, or HELENITE_APP_DIR naming a checkout of it. A standalone clone uses the committed file. `--check`
// exits 1 when a committed file is stale (test/design-system-app.test.mjs runs the same comparison).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { uiKitBundle } from "../packages/create-helenite/assets.mjs";
import { APP_DEMOS, EDITS, PLUGIN_ONLY, REWRITTEN, ROWS, everywhere } from "./design-system-app/frame.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
export const APP = join(root, "Apps/Design System");
const GALLERY = "plugins/core-settings/src/gallery/sections.ts";
const COMMAND = "node scripts/design-system-app.mjs";

/** The app repository's gallery module, or `null` in a standalone clone. */
export function galleryFile(env = process.env) {
	const named = env.HELENITE_APP_DIR;
	const file = join(named ? resolve(named) : resolve(root, ".."), GALLERY);
	if (existsSync(file)) return file;
	if (named) throw new Error(`HELENITE_APP_DIR=${named} has no ${GALLERY}`);
	return null;
}

/** The gallery's sections (`{ id, title, code }`), read by bundling its TypeScript without the host modules it runs in. */
export async function gallerySections(file) {
	const { build } = await import("esbuild");
	const out = await build({
		entryPoints: [file],
		bundle: true,
		format: "esm",
		platform: "neutral",
		write: false,
		logLevel: "warning",
		// `ui` and Obsidian's classes are only used when a demo runs, which nothing here does.
		plugins: [{
			name: "no-host",
			setup(b) {
				b.onResolve({ filter: /^(helenite|obsidian)$/ }, (a) => ({ path: a.path, namespace: "no-host" }));
				b.onLoad({ filter: /.*/, namespace: "no-host" }, () => ({ contents: "export const ui = {}; export class AbstractInputSuggest {}", loader: "js" }));
			},
		}],
	});
	const url = `data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`;
	return (await import(url)).SECTIONS;
}

export const sha1 = (text) => createHash("sha1").update(text).digest("hex");

const demo = (id) => readFileSync(join(here, "design-system-app/demos", `${id}.js`), "utf8").replace(/\n+$/, "");

// What only a plugin has: its App object, the settings rows, host-modal content and Obsidian's classes.
const PLUGIN_CODE = /(?<![\w.])app(?=\s*[,.)}])|\bui\.(settings|dialog)\b|\bAbstractInputSuggest\b|\bMarkdownRenderer\b/;
const TEXT = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*/g;

/** One gallery demo as the app shows it. */
export function adapt({ id, code }, { edits = EDITS, rewritten = REWRITTEN } = {}) {
	const fail = (why) => {
		throw new Error(`gallery demo "${id}" ${why} Update scripts/design-system-app/frame.mjs (and its demos/), then run ${COMMAND}.`);
	};
	let out = everywhere(code);
	if (Object.hasOwn(rewritten, id)) {
		if (sha1(code) !== rewritten[id].sha1) fail(`has changed since the app's demos/${id}.js was written (its sha1 is now ${sha1(code)}).`);
		out = demo(id);
	}
	for (const [from, to] of edits[id] ?? []) {
		if (out.split(from).length !== 2) fail(`no longer holds exactly once the text ${JSON.stringify(from)}.`);
		out = out.replace(from, () => to);
	}
	// A rewritten demo is the app's own; the others must hold nothing of a plugin's outside their strings and comments.
	const left = !Object.hasOwn(rewritten, id) && out.replace(TEXT, "''").split("\n").find((line) => PLUGIN_CODE.test(line));
	if (left) fail(`uses what only a plugin has: ${JSON.stringify(left.trim())}.`);
	return out;
}

/** The app's demos, in the gallery's order, with the app's own placed among them. */
export function appSections(gallery) {
	const known = new Set(gallery.map((s) => s.id));
	for (const id of [...PLUGIN_ONLY, ...Object.keys(EDITS), ...Object.keys(REWRITTEN), ...APP_DEMOS.flatMap((d) => d.after ?? [])]) {
		if (!known.has(id)) throw new Error(`scripts/design-system-app/frame.mjs names "${id}", which the gallery no longer has.`);
	}
	const own = (after) => APP_DEMOS.filter((d) => d.after === after).map(({ id, title }) => ({ id, title, code: demo(id) }));
	const out = [];
	for (const s of gallery) {
		if (PLUGIN_ONLY.includes(s.id)) continue;
		out.push({ id: s.id, title: s.title, code: adapt(s) }, ...own(s.id));
	}
	out.push(...own(null));
	const ids = out.map((s) => s.id);
	const twice = ids.find((id, i) => ids.indexOf(id) !== i);
	if (twice) throw new Error(`two demos have the id "${twice}"`);
	return out.map((s) => ({ ...s, row: ROWS.has(s.id) }));
}

export function renderSections(sections) {
	const entries = sections.map((s) => `{ id: ${JSON.stringify(s.id)}, title: ${JSON.stringify(s.title)}, row: ${s.row}, code: ${JSON.stringify(s.code)}, run: (ui, el) => {\n${s.code}\n} },\n`);
	return [
		`// Generated by scripts/design-system-app.mjs from ${GALLERY} in the Helenite app, plus ui-kit's own parts. Do not`,
		`// edit: change the gallery or scripts/design-system-app/, then run \`${COMMAND}\` (a test fails while this is stale).`,
		"// Each demo is a real function (the frame blocks eval) plus the same code as text.",
		`export const SECTIONS = [\n${entries.join("")}];\n`,
	].join("\n");
}

/** The generated files, by name inside the app folder; `sections.js` only with the gallery at hand. */
export async function outputs(gallery = galleryFile()) {
	const kit = await uiKitBundle();
	const files = {
		"vendor/ui-kit.js": kit.replace(/^(\/\/ [^,\n]+, bundled by create-helenite\.).*/, `$1 Do not edit: run \`${COMMAND}\`.`),
		"ui-kit.css": readFileSync(join(root, "packages/ui-kit/src/ui-kit.css"), "utf8"),
	};
	if (gallery) files["sections.js"] = renderSections(appSections(await gallerySections(gallery)));
	return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const check = process.argv.includes("--check");
	const files = await outputs();
	if (!files["sections.js"]) console.log(`sections.js left as committed: no Helenite app checkout here (set HELENITE_APP_DIR to one)`);
	let stale = false;
	for (const [name, text] of Object.entries(files)) {
		const file = join(APP, name);
		if (!check) {
			writeFileSync(file, text);
			console.log(`wrote ${file}`);
		} else if (!existsSync(file) || readFileSync(file, "utf8") !== text) {
			console.error(`Apps/Design System/${name} is stale: run ${COMMAND}`);
			stale = true;
		}
	}
	if (stale) process.exit(1);
}
