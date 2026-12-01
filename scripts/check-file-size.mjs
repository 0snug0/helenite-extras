// Fails when a source file is over the line limit in rules/code-rules.json, the one place Helenite's code rules live.
// Generated output, tests, fixtures and vendored code are exempt (see the rules file).
//
//   node scripts/check-file-size.mjs [folder...]      folders default to the repository root
//   MAX_LINES=300 node scripts/check-file-size.mjs     override the limit for one run
//
// Other repositories (the helenite app, new projects from create-helenite) import checkFileSize and pass their own folders.
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const RULES_FILE = join(here, '..', 'rules', 'code-rules.json');

export function loadRules(file = RULES_FILE) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Lines in the files under `folders` that break the rules. Returns [{ file, lines }], longest first. */
export function checkFileSize(folders, { rules = loadRules(), limit = Number(process.env.MAX_LINES ?? rules.maxLines), base = process.cwd() } = {}) {
  const code = new RegExp(`\\.(${rules.extensions.join('|')})$`);
  const exemptDir = new Set(rules.exemptDirs);
  const exemptFile = new RegExp(rules.exemptFilePattern);
  const generated = new RegExp(rules.generated.pattern, 'i');
  const offenders = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (exemptDir.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!code.test(name) || exemptFile.test(name)) continue;
      const lines = readFileSync(path, 'utf8').split('\n');
      if (lines.length <= limit) continue;
      if (generated.test(lines.slice(0, rules.generated.headLines).join('\n'))) continue;
      offenders.push({ file: relative(base, path), lines: lines.length });
    }
  };
  for (const folder of folders) {
    try { walk(resolve(base, folder)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return offenders.sort((a, b) => b.lines - a.lines);
}

export function reportFileSize(folders, options) {
  const rules = options?.rules ?? loadRules();
  const limit = Number(process.env.MAX_LINES ?? rules.maxLines);
  const offenders = checkFileSize(folders, options);
  if (offenders.length) {
    console.error(`Files over ${limit} lines (split them into modules; see rules/code-rules.json):`);
    for (const o of offenders) console.error(`  ${o.lines}\t${o.file}`);
    return 1;
  }
  console.log(`ok: no source file over ${limit} lines`);
  return 0;
}

// Compared by real path: a symlinked checkout or /tmp (a link to /private/tmp on macOS) must not make the script exit 0 without checking.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const folders = process.argv.slice(2);
  process.exit(reportFileSize(folders.length ? folders : [resolve(here, '..')]));
}
