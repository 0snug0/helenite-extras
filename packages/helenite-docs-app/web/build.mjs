// Builds the static web page (dist-web/: index.html, one JS and one CSS file, the logos) and, with --serve, previews it
// on localhost and opens it (--no-open to skip opening). One command: `pnpm --filter @helenite/helenite-docs-app web`.
//
// The page's stylesheet is the base theme's variables, colours and design-system parts plus the app frame's base rules
// (app-base.css), the same ones an app frame gets inside Helenite, concatenated into web/dist/base.css.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, preview } from "vite";
import adapter from "../vite.adapter.mjs";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = (...path) => readFileSync(join(here, ...path), "utf8");
const BASE_PARTS = ["00-inter", "01-variables", "02-colors", "06a-design-system-base", "06b-design-system-forms", "06c-design-system-feedback", "06d-design-system-toc"];

export function baseCss() {
	const theme = BASE_PARTS.map((n) => css("../base-theme/css", `${n}.css`));
	return [...theme, css("../ui-kit/src/ui-kit.css"), css("web/vendor/app-base.css")].join("\n");
}

export async function buildWeb({ outDir = join(here, "dist-web") } = {}) {
	mkdirSync(join(here, "web/dist"), { recursive: true });
	writeFileSync(join(here, "web/dist/base.css"), baseCss());
	await build({
		root: join(here, "web"),
		base: "./",
		oxc: adapter.oxc,
		define: { "process.env.NODE_ENV": '"production"' },
		build: { outDir, emptyOutDir: true, target: "es2022" },
		logLevel: "warn",
	});
	return outDir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const outDir = await buildWeb();
	console.log(`built ${outDir}`);
	if (process.argv.includes("--serve")) {
		const server = await preview({ root: join(here, "web"), build: { outDir }, preview: { open: !process.argv.includes("--no-open") } });
		server.printUrls();
	}
}
