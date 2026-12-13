// The Community Hub as a static website, in dist/web/: view.js and view.css (the files the vault gets), web.js (the web `api`
// that mounts them), helenite.css (the design system and base theme, light or dark by the visitor's system) and one
// index.html; the route is the query string. With `--index <file>`, that index.json goes beside them, its screenshots
// copied into the site, and the community-ids.json next to it. Run after `vite build`.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import * as lucide from "lucide";
import { webStyles } from "../../create-helenite/assets.mjs";
import { mirrorScreenshots } from "./mirror.mjs";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = process.env.COMMUNITY_HUB_OUT ?? join(project, "../../Apps/Community Hub");
const out = process.env.COMMUNITY_HUB_WEB ?? join(project, "dist/web");

/** The Lucide icons the app asks the host for (the kit carries its own). */
const ICONS = ["arrow-up-right", "link"];

const flag = process.argv.indexOf("--index");
const indexFile = flag > 0 ? process.argv[flag + 1] : null;
if (!existsSync(join(built, "view.js"))) throw new Error(`no ${join(built, "view.js")}: run the build first`);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of ["view.js", "view.css"]) copyFileSync(join(built, file), join(out, file));
await build({ entryPoints: [join(project, "src/web/web.js")], outfile: join(out, "web.js"), bundle: true, format: "esm", target: "es2022", logLevel: "warning" });
writeFileSync(join(out, "helenite.css"), webStyles());

const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const shapes = Object.fromEntries(ICONS.map((name) => {
	const node = (lucide.icons ?? lucide)[pascal(name)];
	if (!node) throw new Error(`no Lucide icon ${name}`);
	return [name, node.map(([tag, attrs]) => [tag, Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]))])];
}));
writeFileSync(join(out, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Helenite Community Hub</title>
<meta name="description" content="Plugins, vault apps and themes for Helenite, and what each one asks for.">
<link rel="stylesheet" href="helenite.css">
<link rel="stylesheet" href="view.css">
<script type="application/json" id="hub-icons">${JSON.stringify(shapes).replace(/</g, "\\u003c")}</script>
<script type="module" src="web.js"></script>
</head>
<body>
<div id="hub"></div>
<noscript>The Community Hub needs JavaScript.</noscript>
</body>
</html>
`);

if (indexFile) {
	const index = await mirrorScreenshots(JSON.parse(readFileSync(resolve(indexFile), "utf8")), out);
	writeFileSync(join(out, "index.json"), `${JSON.stringify(index)}\n`);
	// Obsidian's plugin ids, written beside index.json by `registry.mjs index`: the Publish page flags a taken id.
	const ids = join(dirname(resolve(indexFile)), "community-ids.json");
	if (existsSync(ids)) copyFileSync(ids, join(out, "community-ids.json"));
}
console.log(`build:web: wrote ${out}`);
