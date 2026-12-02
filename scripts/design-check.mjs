#!/usr/bin/env node
// Checks plugins, vault apps and themes against the design system, with the same module as Plugin Studio's Check page
// (packages/plugin-studio/src/check). See docs/dev/design-system.md, "Check a project".
//
//   node scripts/design-check.mjs <folder>... [--json] [--kind plugin|app|theme|code]
//
// Exit 0: nothing found. 1: findings. 2: bad usage.
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { check, kindOf, sources } from "../packages/plugin-studio/src/check/index.js";

const KINDS = ["plugin", "app", "theme", "code"];
const USAGE = `Usage: node scripts/design-check.mjs <folder>... [--json] [--kind ${KINDS.join("|")}]`;

const stat = (path) => {
	try {
		return statSync(path);
	} catch {
		return null;
	}
};

/** Every file under a folder, relative to it. Dot entries and node_modules hold nothing to check, and a linked folder is not followed. */
function walk(dir, rel = "", out = []) {
	for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
		if (e.name.startsWith(".") || e.name === "node_modules") continue;
		const path = rel ? `${rel}/${e.name}` : e.name;
		if (e.isDirectory()) walk(dir, path, out);
		else if (e.isFile() || (e.isSymbolicLink() && stat(join(dir, path))?.isFile())) out.push(path);
	}
	return out;
}

/** One folder's result: `{ folder, kind, findings, ignored, checked }`, with paths relative to the folder. */
export function checkFolder(folder, kind) {
	const dir = resolve(folder);
	const paths = walk(dir).sort();
	const as = kind ?? kindOf(paths);
	const files = sources(paths).map((path) => ({ path, text: readFileSync(join(dir, path), "utf8") }));
	return { folder, kind: as, ...check({ kind: as, files }) };
}

export function format(folder, f) {
	const ds = f.use.ds ? `  [design-system page=${f.use.ds.page}${f.use.ds.section ? ` section=${f.use.ds.section}` : ""}]` : "";
	return `${join(folder, f.file)}:${f.line}  ${f.rule}  ${f.message} -> ${f.use.text}${ds}`;
}

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function usage(message) {
	console.error(`${message}\n${USAGE}`);
	return 2;
}

function main(args) {
	const folders = [];
	let json = false;
	let kind;
	for (let i = 0; i < args.length; i++) {
		if (args[i] === "--json") json = true;
		else if (args[i] === "--kind" && KINDS.includes(args[i + 1])) kind = args[++i];
		else if (args[i].startsWith("-")) return usage(`Unknown or incomplete option ${args[i]}`);
		else folders.push(args[i]);
	}
	if (!folders.length) return usage("Name a folder to check");
	const missing = folders.find((f) => !stat(f)?.isDirectory());
	if (missing) return usage(`${missing} is not a folder`);
	const results = folders.map((f) => checkFolder(f, kind));
	if (json) console.log(JSON.stringify(results, null, "\t"));
	else {
		for (const r of results) {
			for (const f of r.findings) console.log(format(r.folder, f));
			for (const f of r.failed) console.log(`${join(r.folder, f.file)}  could not be checked: ${f.message}`);
		}
		const findings = results.flatMap((r) => r.findings.map((f) => join(r.folder, f.file)));
		const checked = results.reduce((n, r) => n + r.checked.length, 0);
		const ignored = results.reduce((n, r) => n + r.ignored.length, 0);
		console.log(`${count(findings.length, "finding")} in ${count(new Set(findings).size, "file")}; ${count(checked, "file")} checked, ${ignored} ignored`);
	}
	// A file that could not be checked is not a clean one.
	return results.some((r) => r.findings.length || r.failed.length) ? 1 : 0;
}

// realpath: the script may be run through a link to the repository.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
