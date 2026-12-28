#!/usr/bin/env node
// Bundles the composition into out/video/index.html, one file with everything in it (styles, the Inter face, GSAP, the drawn
// parts), which is what HyperFrames renders: `pnpm --filter @helenite/intro-video build`. out/ is not committed.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { webStyles } from "../../create-helenite/assets.mjs";
import { DURATION, SIZE } from "../src/scenes.js";
import { VIDEOS } from "../src/videos/index.js";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const out = join(project, "out");

/** The videos `build` and `render` take by name: the site's, then the "agents in your apps" ones (src/videos/). */
export const NAMES = ["intro", ...Object.keys(VIDEOS)];

/** Writes the page to `<folder>/index.html`; `poster` is the one-picture version, `name` the video (the site's when left out). */
export async function writePage({ poster = false, name = "intro" } = {}) {
	const video = VIDEOS[name];
	const bundle = await build({
		entryPoints: [join(project, "src/main.js")], outdir: out, bundle: true, write: false, format: "esm", target: "es2022",
		loader: { ".svg": "text" }, minify: true, legalComments: "none", logLevel: "warning",
	});
	const text = (ext) => bundle.outputFiles.filter((f) => f.path.endsWith(ext)).map((f) => f.text).join("\n");
	// The web stylesheet follows the visitor's light or dark setting. The video is dark, except where the last scene puts
	// `is-light` on the body to show the switch.
	const theme = webStyles().replaceAll("@media (prefers-color-scheme: dark) {\n  body {", "@media all {\n  body:not(.is-light) {");
	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${SIZE.width}, height=${SIZE.height}">
<title>Helenite intro</title>
<style>${theme}</style>
<style>${text(".css")}</style>
</head>
<body>
<div id="intro" data-composition-id="intro" data-start="0" data-duration="${video?.DURATION ?? DURATION}" data-width="${SIZE.width}" data-height="${SIZE.height}">
<div id="stage"${poster ? ' data-poster="true"' : ""}${video ? ` data-video="${name}"` : ""}></div>
</div>
<script type="module">${text(".js").replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
	const folder = join(out, `${poster ? "poster" : "video"}${video ? `-${name}` : ""}`);
	mkdirSync(folder, { recursive: true });
	const file = join(folder, "index.html");
	writeFileSync(file, html);
	return file;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const name = process.argv.slice(2).find((arg) => !arg.startsWith("-")) ?? "intro";
	if (!NAMES.includes(name)) { console.error(`build: no video named ${name}; there are ${NAMES.join(", ")}`); process.exit(1); }
	console.log(`wrote ${relative(process.cwd(), await writePage({ name }))}`);
}
