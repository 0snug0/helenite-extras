// The last step of build:web: the site's Docs and Library tabs open two other apps, which on the web are their own
// exports. This copies each into the site's web/ when it has been built, so the whole site is one folder:
//
//   web/docs/      the docs      (pnpm --filter @helenite/helenite-docs-app build:web)
//   web/library/   the library   (pnpm --filter @helenite/community-hub build:web)
//
// One that is not built is left out, with a line saying how to build it; its tab then leads nowhere on the web.
// `--web <dir>` copies into another folder than web/, and HELENITE_SITE_EXPORTS (a JSON object, name to folder)
// replaces where the exports are read from: both are for the test.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Each export: the folder it is copied to under web/, where its build writes it, and the command that builds it. */
export const EXPORTS = [
	{ name: "docs", from: join(project, "../helenite-docs-app/web"), build: "pnpm --filter @helenite/helenite-docs-app build:web" },
	{ name: "library", from: join(project, "../community-hub/dist/web"), build: "pnpm --filter @helenite/community-hub build:web" },
];

/** Copies each built export into `web`; answers `{ copied, missing }`, the names of each. */
export function copyExports(web, exports = EXPORTS) {
	const copied = [];
	const missing = [];
	for (const e of exports) {
		const to = join(web, e.name);
		rmSync(to, { recursive: true, force: true });
		if (!existsSync(join(e.from, "index.html"))) { missing.push(e.name); continue; }
		cpSync(e.from, to, { recursive: true });
		copied.push(e.name);
	}
	return { copied, missing };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const flag = process.argv.indexOf("--web");
	const web = flag > 0 ? resolve(process.argv[flag + 1]) : join(project, "web");
	const over = process.env.HELENITE_SITE_EXPORTS ? JSON.parse(process.env.HELENITE_SITE_EXPORTS) : null;
	const exports = EXPORTS.map((e) => (over?.[e.name] ? { ...e, from: resolve(over[e.name]) } : e));
	const { copied, missing } = copyExports(web, exports);
	if (copied.length) console.log(`build:web: copied ${copied.map((n) => `/${n}/`).join(" and ")} into web/`);
	for (const name of missing) console.warn(`build:web: /${name}/ is not in web/ (not built). Build it with: ${exports.find((e) => e.name === name).build}`);
}
