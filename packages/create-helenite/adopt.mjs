// create-helenite --adopt <project-dir>: moves an app-vite, app-docs or app-site project made with the old --app-dir (a
// project outside the vault, with helenite.json holding the app folder) into that app folder, where the source now lives
// (<vault>/Apps/<Name>/ with src/, package.json and a git-ignored build/). The old project is only read, never changed.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { codeRulesFile } from './assets.mjs';

// Left in the app folder without being in the way: the manifest (replaced), the old built copies (deleted), a build/ and the rest.
const ALLOWED = new Set(['app.md', 'view.js', 'view.css', '.omc', '.DS_Store', 'build']);
// Never copied, at any depth; and only at the project's root.
// The agent folders come from the vault ignore catalog (rules/vault-gitignore.json), the one list.
const agentFolders = Object.values(JSON.parse(readFileSync(codeRulesFile('rules/vault-gitignore.json'), 'utf8')).agents).flat().map((p) => p.split('/')[0]).filter((p) => p.startsWith('.'));
const SKIP_ANYWHERE = new Set(['node_modules', '.git', '__pycache__', '.DS_Store', ...agentFolders]);
const SKIP_AT_ROOT = new Set(['helenite.json', 'view.js', 'view.css', 'build']);
const IGNORED = ['node_modules/', 'build/'];

/** Every file under `dir` that is copied, as paths relative to `root`. */
function copied(root, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const abs = join(dir, e.name);
    if (SKIP_ANYWHERE.has(e.name) || (dir === root && SKIP_AT_ROOT.has(e.name)) || e.isSymbolicLink()) return [];
    return e.isDirectory() ? copied(root, abs) : [relative(root, abs)];
  });
}

const OLD_CONFIG = /^const config = existsSync\(join\(here, "helenite\.json"\)\)[^\n]*\nconst outDir = config\.appDir[^\n]*\n/m;
const OLD_PLUGIN = /^[ \t]*\{ name: "helenite-app-md"[^\n]*\n/m;
const OLD_IMPORT = /^import \{ copyFileSync, existsSync, readFileSync \} from "node:fs";\n/m;
const OLD_EMPTY = /emptyOutDir: false,[^\n]*/;

/** The vite.config.mjs text with the old appDir logic replaced by build/, or null when it is not the known shape. */
export function rewriteViteConfig(text) {
  if (!OLD_CONFIG.test(text) || !OLD_PLUGIN.test(text)) return null;
  return text
    .replace(OLD_CONFIG, 'const outDir = join(here, "build");\n')
    .replace(OLD_PLUGIN, '')
    .replace(OLD_IMPORT, '')
    .replace(OLD_EMPTY, 'emptyOutDir: true, // build/ holds only build output');
}

/** Moves the project into its app folder. Returns the lines to print; throws an Error when it must refuse. */
export function adopt(projectArg, { dryRun = false } = {}) {
  const project = resolve(projectArg);
  const configFile = join(project, 'helenite.json');
  if (!existsSync(configFile)) throw new Error(`${project} has no helenite.json: --adopt is for a project made with the old --app-dir (it names the app folder as "appDir").`);
  let config;
  try {
    config = JSON.parse(readFileSync(configFile, 'utf8'));
  } catch (e) {
    throw new Error(`${configFile} is not valid JSON: ${e.message}`);
  }
  if (typeof config.appDir !== 'string' || !config.appDir) throw new Error(`${configFile} has no "appDir".`);
  const appDir = resolve(project, config.appDir);
  if (appDir === project || appDir.startsWith(project + sep) || project.startsWith(appDir + sep)) throw new Error(`the app folder ${appDir} and the project ${project} contain one another: pick a folder outside the Helenite project.`);

  const present = existsSync(appDir) ? readdirSync(appDir) : [];
  const inTheWay = present.filter((n) => !ALLOWED.has(n));
  if (inTheWay.length) throw new Error(`${appDir} holds files that are not an app's build output, so nothing was changed. In the way: ${inTheWay.join(', ')}. Move them away and run it again.`);
  if (existsSync(join(appDir, 'build')) && !lstatSync(join(appDir, 'build')).isDirectory()) throw new Error(`${join(appDir, 'build')} is not a folder.`);

  const list = copied(project);
  if (!list.includes('app.md')) throw new Error(`${project} has no app.md.`);
  const out = [`${dryRun ? 'Would adopt' : 'Adopting'} ${project} into ${appDir}`];
  const say = (line) => out.push(`  ${line}`);
  const stale = ['view.js', 'view.css'].filter((n) => present.includes(n));

  const warnings = [];
  const config2 = list.includes('vite.config.mjs') ? rewriteViteConfig(readFileSync(join(project, 'vite.config.mjs'), 'utf8')) : null;
  const rewrite = list.includes('vite.config.mjs') && config2 !== null;
  if (list.includes('vite.config.mjs') && !rewrite) {
    const text = readFileSync(join(project, 'vite.config.mjs'), 'utf8');
    if (/appDir|helenite\.json/.test(text)) warnings.push('vite.config.mjs does not match the known shape: it was copied as it is. Point build.outDir at build/ in the app folder (join(here, "build")).');
  }

  say(`copy ${list.length} file${list.length === 1 ? '' : 's'} (not node_modules, .git, helenite.json, the built view.js/view.css, build/, agent folders such as .omc and .superpowers, __pycache__)`);
  say('app.md replaces the one in the app folder');
  for (const n of stale) say(`delete the old built ${n} in the app folder`);
  if (rewrite) say('rewrite vite.config.mjs: it builds into build/ now and no longer copies app.md');
  say(`write .gitignore with ${IGNORED.join(' and ')}`);

  if (!dryRun) {
    mkdirSync(appDir, { recursive: true });
    for (const rel of list) {
      mkdirSync(dirname(join(appDir, rel)), { recursive: true });
      copyFileSync(join(project, rel), join(appDir, rel));
    }
    for (const n of stale) rmSync(join(appDir, n), { force: true });
    if (rewrite) writeFileSync(join(appDir, 'vite.config.mjs'), config2);
    const ignoreFile = join(appDir, '.gitignore');
    const lines = existsSync(ignoreFile) ? readFileSync(ignoreFile, 'utf8').split('\n').map((l) => l.trim()) : [];
    const missing = IGNORED.filter((l) => !lines.includes(l));
    if (missing.length || !existsSync(ignoreFile)) writeFileSync(ignoreFile, `${[...(existsSync(ignoreFile) ? readFileSync(ignoreFile, 'utf8').trimEnd().split('\n') : []), ...missing].filter(Boolean).join('\n')}\n`);
  }
  for (const w of warnings) out.push(`Warning: ${w}`);
  out.push('', 'Next:', `  cd ${appDir} && npm install && npm run build   # or press Reload on the app in Helenite: it installs and builds`, `  The old project ${project} is left as it was: delete it once the app loads.`);
  return out;
}
