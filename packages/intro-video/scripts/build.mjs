#!/usr/bin/env node
// Bundles the composition into out/video/index.html, one file with everything in it (styles, the Inter face, GSAP, the drawn
// parts), which is what HyperFrames renders: `pnpm --filter @helenite/intro-video build`. out/ is not committed.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { webStyles } from "../../create-helenite/assets.mjs";
import { DURATION, SIZE } from "../src/scenes.js";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const out = join(project, "out");

/** Writes the page to `<folder>/index.html`; `poster` is the one-picture version. */
export async function writePage({ poster = false } = {}) {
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
<div id="intro" data-composition-id="intro" data-start="0" data-duration="${DURATION}" data-width="${SIZE.width}" data-height="${SIZE.height}">
<div id="stage"${poster ? ' data-poster="true"' : ""}></div>
</div>
<script type="module">${text(".js").replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
	const folder = join(out, poster ? "poster" : "video");
	mkdirSync(folder, { recursive: true });
	const file = join(folder, "index.html");
	writeFileSync(file, html);
	return file;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(`wrote ${relative(process.cwd(), await writePage())}`);
