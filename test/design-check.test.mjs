// The design-system checker (packages/plugin-studio/src/check) and its command line script (scripts/design-check.mjs). The
// Check page runs the same module; helenite's plugins/core-build/test/plugin-studio.test.ts compares the two.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DS_SECTIONS } from '../scripts/plugin-studio-docs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mod = (p) => import(pathToFileURL(join(root, 'packages/plugin-studio/src/check', p)).href);
const { check, kindOf, wanted, sources, RULES } = await mod('index.js');
const data = await mod('data.js');

const run = (path, text, kind = 'app') => check({ kind, files: [{ path, text }] });
const projectRule = (f) => f.startsWith('projects');
/** `rule@line` of each finding. */
const found = (path, text, kind) => run(path, text, kind).findings.map((f) => `${f.rule}@${f.line}`);
const css = (text, kind) => found('view.css', text, kind);
const js = (text, kind) => found('view.js', text, kind);
const only = (path, text, kind) => {
  const { findings } = run(path, text, kind);
  assert.equal(findings.length, 1, JSON.stringify(findings, null, 1));
  return findings[0];
};

test('data.js knows the parts: classes, variables, wildcard prefixes and token values', () => {
  assert.ok(data.CLASSES.includes('hel-button') && data.CLASSES.includes('hel-poster'), 'base theme and ui-kit.css classes');
  assert.ok(data.VARIABLES.includes('--hel-ring') && data.VARIABLES.includes('--hel-card-min'));
  assert.ok(data.PREFIXES.includes('--hel-table-'), JSON.stringify(data.PREFIXES));
  assert.ok(!data.PREFIXES.includes('hel-') && !data.PREFIXES.includes('--hel-'), 'a wildcard for everything would hide every unknown name');
  assert.equal(data.TOKENS.size['8px'], '--size-4-2');
  assert.equal(data.TOKENS.size['4px'], '--size-4-1');
  assert.equal(data.TOKENS.size['2px'], '--size-2-1');
  assert.equal(data.TOKENS.radius['6px'], '--radius-m');
  assert.equal(data.TOKENS.fontSize['13px'], '--font-ui-small');
  assert.equal(data.TOKENS.weight['600'], '--font-semibold');
});

test('a finding says file, line, rule, reason and what to use, with its Design System page', () => {
  const f = only('a/view.css', '.mine {\n  color: #ff0000;\n}\n');
  assert.deepEqual({ file: f.file, line: f.line, rule: f.rule }, { file: 'a/view.css', line: 2, rule: 'colour' });
  assert.match(f.message, /#ff0000/);
  assert.match(f.use.text, /var\(--color-red\)/);
  assert.deepEqual(f.use.ds, { page: 'tokens' });
});

test('colour: literals in declarations, custom properties too', () => {
  assert.deepEqual(css('.a { color: #fff; }\n.b { --mine: rgb(1, 2, 3); }\n.c { border: 1px solid hsla(0, 0%, 0%, 0.1); }\n.d { background: white; }'), ['colour@1', 'colour@2', 'colour@3', 'colour@4']);
  assert.match(only('view.css', '.a { background: #f8f8f8; }').use.text, /--background-primary/);
  assert.match(only('view.css', '.a { border-color: #ddd; }').use.text, /--background-modifier-border/);
  assert.match(only('view.css', '.a { color: #222; }').use.text, /--text-normal/);
  assert.match(only('view.css', '.a { box-shadow: 0 0 3px rgba(0,0,0,.2); }').use.text, /--shadow-s/);
  assert.match(only('view.css', '.a { fill: #2a7fd5; }').use.text, /--color-blue/);
});

test('colour: tokens, keywords, fallbacks and non-colours pass', () => {
  assert.deepEqual(css(`
.a { color: var(--text-muted, #999); background: transparent; border-color: currentColor; fill: inherit; }
.b { color: rgb(var(--color-red-rgb)); background: rgba(var(--mono-rgb-100), 0.1); }
.c { background: url("data:image/svg+xml;utf8,<svg fill='#fff'/>"); white-space: nowrap; grid-area: gold; }
#add { color: var(--a, var(--b, red)); content: "red"; }
.d { background: color-mix(in srgb, var(--text-accent) 20%, transparent); transition: color 0.2s; }
`), []);
});

test('colour in JS: a wholly-colour string, or a style assignment', () => {
  assert.deepEqual(js(`const a = "#1db954";\nconst b = 'rgb(0, 0, 0)';\nel.style.color = "red";\nel.style.cssText = "background: #000";\nel.setCssStyles({ borderColor: "#fff" });\nel.style.setProperty("color", "blue");\nel.setAttribute("style", "color: #abc");\nconst h = '<p style="color: #abc">x</p>';`),
    ['colour@1', 'colour@2', 'colour@3', 'colour@4', 'colour@5', 'colour@6', 'colour@7', 'colour@8']);
  assert.deepEqual(found('view.tsx', 'const x = <div style={{ color: "red" }} />;'), ['colour@1']);
});

test('colour in JS: prose, names, ids, selectors, computed values and comments pass', () => {
  assert.deepEqual(js(`// a #fff comment
/* rgb(1,2,3) */
const tone = "red";
const s = "Issue #123 is open";
const t = document.querySelector("#add");
el.style.color = value;
el.style.background = \`rgb(\${r}, \${g}, 0)\`;
const c = "var(--text-muted)";
const re = /#fff|'/g; const after = "plain";
const style = new Intl.NumberFormat("en", { style: "currency" });
`), []);
});

test('spacing: a px equal to a token, in padding, margin and gap', () => {
  assert.deepEqual(css('.a { padding: 8px 12px; }\n.b { margin-top: -4px; }\n.c { gap: 16px; }'), ['spacing@1', 'spacing@2', 'spacing@3']);
  assert.match(only('view.css', '.a { padding: 8px 12px; }').use.text, /var\(--size-4-2\).*var\(--size-4-3\)/);
  assert.match(only('view.css', '.a { margin: -4px; }').use.text, /calc\(-1 \* var\(--size-4-1\)\)/);
  assert.deepEqual(js('el.style.marginLeft = "8px";\nel.setCssStyles({ padding: "4px" });'), ['spacing@1', 'spacing@2']);
  assert.deepEqual(found('view.jsx', 'const x = <div style={{ gap: 8 }} />;'), ['spacing@1']);
});

test('spacing: 0, 1px, off-scale values, tokens and other properties pass', () => {
  assert.deepEqual(css('.a { padding: 0 1px; margin: 7px 100px; gap: var(--size-4-2, 8px); width: 8px; top: 4px; }'), []);
  assert.deepEqual(js('el.style.padding = `${x}px`;\nconst gap = "8px";'), []);
});

test('radius: a px equal to a token', () => {
  assert.deepEqual(css('.a { border-radius: 6px; }\n.b { border-top-left-radius: 4px; }'), ['radius@1', 'radius@2']);
  assert.match(only('view.css', '.a { border-radius: 10px; }').use.text, /--radius-l/);
  assert.deepEqual(css('.a { border-radius: 50%; }\n.b { border-radius: 999px; }\n.c { border-radius: var(--radius-s); }'), []);
});

test('font: literal family, size, weight and the shorthand', () => {
  assert.deepEqual(css('.a { font-family: Arial, sans-serif; }\n.b { font-size: 13px; }\n.c { font-weight: 600; }\n.d { font: 500 15px/1.4 monospace; }'), ['font@1', 'font@2', 'font@3', 'font@4']);
  assert.match(only('view.css', '.a { font-family: monospace; }').use.text, /--font-monospace/);
  assert.match(only('view.css', '.a { font: 600 13px/1.4 sans-serif; }').use.text, /--font-semibold.*--font-ui-small.*--font-interface/);
  assert.deepEqual(js('el.style.fontWeight = "700";'), ['font@1']);
});

test('font: tokens, keywords, off-scale sizes and @font-face pass', () => {
  assert.deepEqual(css(`
.a { font-family: var(--font-text); font-size: 14px; font-weight: bold; font: inherit; }
.b { font: var(--font-medium) var(--font-ui-small) var(--font-interface); font-size: 1.2em; font-family: inherit; }
@font-face { font-family: "Mine"; font-weight: 400; src: url(data:font/woff2;base64,AA); }
`), []);
});

test('control: a hand-built control a part covers', () => {
  assert.deepEqual(js(`el.createEl("button", { text: "x" });
document.createElement('select');
h(el, "table");
h("textarea", {});
el.innerHTML = '<dialog open></dialog>';
new Notice("hi");
window.confirm("sure?");
globalThis.prompt("name");
window.alert("x");
React.createElement("input", { type: "range" });`), Array.from({ length: 10 }, (_, i) => `control@${i + 1}`));
  assert.deepEqual(found('view.tsx', 'export const a = <button onClick={go}>Go</button>;\nexport const b = <input\n  type="checkbox" />;'), ['control@1', 'control@2']);
});

test('control: the part named is the one for the input type', () => {
  const use = (code, kind = 'app') => only('view.js', code, kind).use;
  assert.deepEqual(use('el.createEl("input", { type: "checkbox" });').ds, { page: 'components', section: 'controls' });
  assert.match(use('el.createEl("input", { type: "checkbox" });').text, /toggle/);
  assert.match(use('el.createEl("input", { type: "range" });').text, /slider/);
  assert.match(use('el.createEl("input", { type: "search" });').text, /searchInput/);
  assert.match(use('el.createEl("input", { type: "radio" });').text, /choiceList/);
  assert.match(use('el.createEl("input");').text, /textInput/);
  assert.match(use('el.createEl("button");', 'plugin').text, /ui\.button/);
  assert.match(use('el.createEl("button");', 'app').text, /button.*ui-kit\.js/);
  assert.match(use('new Notice("x");', 'plugin').text, /ui\.notice/);
  assert.deepEqual(use('el.createEl("table");').ds, { page: 'components', section: 'tables' });
});

test('control: other elements, inputs no part covers, prose and comments pass', () => {
  assert.deepEqual(js(`el.createEl("div"); h(el, "code", "button"); el.createEl("input", { type: "file" });
el.createEl("input", { type: "hidden" }); el.createEl("input", { type: "color" });
// el.createEl("button")
const s = "press the button";
confirm(app, { title: "x" });
this.window.confirmAll();
el.querySelector("button");`), []);
  // A word in quotes after JSX text is not code, and a TypeScript generic is not a tag.
  assert.deepEqual(found('view.tsx', "const a = <p>Don't press</p>;\nconst b: Array<string> = [];"), []);
  assert.deepEqual(found('view.tsx', "const a = <p>Don't <button>x</button> it's</p>;"), ['control@1']);
});

test('restyle: a rule whose subject is a part or a bare control and sets its look', () => {
  assert.deepEqual(css('.hel-button { background: var(--text-accent); }\n.mine .hel-card::before { box-shadow: none; }\n.mine button:hover { padding: var(--size-4-1); }\n.a, .hel-table > td, input[type=text] {\n  border: 0;\n}\n.hel-badge { &.is-accent { color: var(--text-muted); } }\n.b:is(.hel-chip, .c) { height: auto; }'),
    ['restyle@1', 'restyle@2', 'restyle@3', 'restyle@4', 'restyle@7', 'restyle@8']);
  const f = only('view.css', '.x .hel-list-row-title { color: var(--text-muted); font-weight: var(--font-bold); }');
  assert.match(f.message, /\.hel-list-row-title.*color, font-weight/);
  assert.deepEqual(f.use.ds, { page: 'components', section: 'list-rows' });
  assert.deepEqual(only('view.css', 'select { border-radius: var(--radius-s); }').use.ds, { page: 'components', section: 'controls' });
});

test('restyle: layout, --hel- variables, own classes and descendants of a part pass', () => {
  assert.deepEqual(css(`
.hel-card { margin: 0; display: flex; align-items: center; gap: var(--size-4-2); width: 100%; order: 2; flex: 1; grid-column: 1; }
.hel-table { --hel-table-ring: transparent; }
.hel-card .mine { color: var(--text-muted); }
button.mine { color: var(--text-muted); }
.mine:not(.hel-card) { padding: var(--size-4-2); }
.list:has(> .hel-chip) { padding: var(--size-4-2); }
@keyframes spin { from { color: var(--text-muted); } 50% { color: var(--text-faint); } }
`), []);
});

test('unknown: hel- classes and variables the design system does not have', () => {
  assert.deepEqual(css('.hel-buton { margin: 0; }\n.a { color: var(--hel-nope); }\nbody { --hel-mine: 1; }'), ['unknown@1', 'unknown@2', 'unknown@3']);
  assert.match(only('view.css', '.hel-buton { margin: 0; }').use.text, /hel-button/);
  assert.match(only('view.css', 'body { --hel-rang: 0; }').use.text, /--hel-ring/);
  assert.deepEqual(js(`el.addClass("hel-nope");
el.className = "mine hel-nope";
el.classList.add("a", "hel-nope");
el.createDiv({ cls: ["hel-nope"] });
el.createDiv("hel-nope");
el.createEl("div", "hel-nope");
el.querySelector(".hel-nope .x");
el.style.setProperty("--hel-nope", "1");
el.toggleClass(on ? "hel-nope" : "", on);
const h = '<div class="hel-nope"></div>';
el.className = \`hel-nope \${extra}\`;`), Array.from({ length: 11 }, (_, i) => `unknown@${i + 1}`));
  assert.deepEqual(found('view.tsx', 'const a = <div className="hel-nope" />;'), ['unknown@1']);
});

test('unknown: real names, wildcard names, built-up names and unrelated strings pass', () => {
  assert.deepEqual(css('.hel-page { margin: 0; }\nbody { --hel-table-head: transparent; }\n.a { margin: var(--hel-toolbar-gap); }'), []);
  assert.deepEqual(js(`el.addClass("hel-page", "hel-toolbar-end"); el.className = \`hel-badge is-\${tone}\`;
el.addClass(\`hel-\${kind}\`); el.classList.add("hel-" + kind); el.addClass("helenite-mine");
const note = "hel-nope is only a word here"; const key = { id: "hel-nope" };`), []);
});

test('themes: overriding variables is their job; unknown names, :root, literal part colours and bare mod- classes are not', () => {
  const t = (text) => css(text, 'theme');
  assert.deepEqual(t(`
body { --hel-segment-active-bg: #123456; }
.theme-light { --background-primary: #fdfcff; --radius-s: 3px; }
.hel-badge { border-radius: 0; padding: 8px; font-family: serif; --hel-ring: 0 0 0 1px red; }
.theme-dark .hel-button.mod-cta { color: var(--text-on-accent); }
.workspace { background: #000; }
`), []);
  assert.deepEqual(t('.hel-nope { margin: 0; }\n:root { --hel-segment-track: red; }\n.theme-dark .hel-badge { color: #fff; }\n.modal .mod-cta { opacity: 1; }\n.mod-warning:hover,\n.a { opacity: 1; }'),
    ['unknown@1', 'root-var@2', 'part-colour@3', 'obsidian-class@4', 'obsidian-class@5']);
  assert.match(only('theme.css', '.hel-card { border: 1px solid #000; }', 'theme').use.text, /\.theme-light.*\.theme-dark/);
  assert.match(only('theme.css', '.mod-cta { opacity: 1; }', 'theme').use.text, /\.hel-button\.mod-cta/);
});

test('ignore: a comment on the line or the line above, with a reason', () => {
  const r = run('view.css', '/* hel-ignore colour: brand green */\n.a { color: #1db954; }\n.b { color: #000; } /* hel-ignore colour: the logo */\n.c { color: #000; }');
  assert.deepEqual(r.findings.map((f) => f.line), [4]);
  assert.deepEqual(r.ignored.map((f) => [f.line, f.rule, f.reason]), [[2, 'colour', 'brand green'], [3, 'colour', 'the logo']]);
  const j = run('view.js', '// hel-ignore control: the part cannot take a file drop\nel.createEl("button");\nel.createEl("button"); // hel-ignore control: same\n\nel.createEl("button");');
  assert.deepEqual(j.findings.map((f) => f.line), [5]);
  assert.equal(j.ignored.length, 2);
});

test('ignore: only the rule named; no reason or an unknown rule is a finding and hides nothing', () => {
  assert.deepEqual(js('// hel-ignore colour: not this one\nel.createEl("button");'), ['control@2']);
  assert.deepEqual(js('// hel-ignore control\nel.createEl("button");'), ['ignore@1', 'control@2']);
  assert.deepEqual(js('// hel-ignore control:\nel.createEl("button");'), ['ignore@1', 'control@2']);
  assert.deepEqual(css('/* hel-ignore color: American */\n.a { color: #000; }'), ['ignore@1', 'colour@2']);
  assert.deepEqual(js('const s = "// hel-ignore control: in a string";\nel.createEl("button");'), ['control@2']);
});

test('kindOf: app, theme, plugin, else code', () => {
  assert.equal(kindOf(['app.md', 'view.js']), 'app');
  assert.equal(kindOf(['manifest.json', 'theme.css', 'README.md']), 'theme');
  assert.equal(kindOf(['manifest.json', 'theme.css', 'src/main.ts']), 'plugin');
  assert.equal(kindOf(['manifest.json', 'theme.css', 'main.js']), 'plugin');
  assert.equal(kindOf(['manifest.json', 'src/main.ts']), 'plugin');
  assert.equal(kindOf(['Apps/Media/app.md', 'x.js']), 'code');
});

test('wanted and sources: the author’s own sources and the manifests', () => {
  for (const p of ['view.js', 'a.mjs', 'src/main.ts', 'src/x.tsx', 'x.jsx', 'styles.css', 'manifest.json', 'app.md', 'Apps/Media/app.md', 'pages/testing/index.js']) assert.ok(wanted(p), p);
  for (const p of ['README.md', 'data.json', 'package.json', '.helenite/x.js', 'src/.hidden.js', 'node_modules/a/b.js', 'dist/main.js', 'vendor/ui-kit.js', 'test/a.ts', 'src/tests/a.ts', 'a.test.js', 'vite.config.ts', 'x.d.ts', 'ui-kit.js', 'lib/ui-kit.css']) assert.ok(!wanted(p), p);
  // A build config beside src/ means the root view.js, view.css and main.js are its output.
  const built = ['src/main.tsx', 'vite.config.js', 'view.js', 'view.css', 'main.js', 'src/view.js', 'app.md'];
  assert.deepEqual(sources(built), ['src/main.tsx', 'src/view.js', 'app.md']);
  assert.deepEqual(sources(['src/main.ts', 'main.js', 'build.mjs']), ['src/main.ts', 'build.mjs']);
  assert.deepEqual(sources(['view.js', 'src/a.js']), ['view.js', 'src/a.js']);
  // A create-helenite Vite app builds into build/: that output is not the author's either.
  assert.deepEqual(sources(['app.md', 'src/main.jsx', 'vite.config.mjs', 'build/view.js', 'build/view.css', 'build/extra.js']), ['app.md', 'src/main.jsx', 'build/extra.js']);
});

test('check: generated files are skipped, results are sorted, every finding links to a real page', () => {
  const r = check({ kind: 'app', files: [
    { path: 'z.css', text: '.a { color: #000; }' },
    { path: 'gen.js', text: '// Generated by scripts/x.mjs. Do not edit\nel.createEl("button");' },
    { path: 'kit.js', text: '// @helenite/ui-kit 0.1.0, bundled\nel.createEl("button");' },
    { path: 'view.css', text: '/* Generated by Vite from src/. Do not edit. */\n.hel-option { color: #000; }' },
    { path: 'a.js', text: 'el.createEl("button");\nel.style.padding = "8px"; el.style.color = "red";' },
    { path: 'app.md', text: 'color: #000' },
  ] });
  assert.deepEqual(r.findings.map((f) => `${f.file}:${f.line}:${f.rule}`), ['a.js:1:control', 'a.js:2:colour', 'a.js:2:spacing', 'z.css:1:colour']);
  assert.deepEqual(r.checked, ['a.js', 'z.css']);
  for (const f of r.findings) {
    assert.ok(RULES.includes(f.rule), f.rule);
    if (f.use.ds.page === 'components') assert.ok(Object.hasOwn(DS_SECTIONS, f.use.ds.section), f.use.ds.section);
    else assert.equal(f.use.ds.page, 'tokens');
  }
});

test('every part the rules point at has a Design System section', async () => {
  const { PART_SECTIONS } = await mod('rules.js');
  for (const id of PART_SECTIONS) assert.ok(Object.hasOwn(DS_SECTIONS, id), id);
});

// ---- the command line script ----

const script = join(root, 'scripts/design-check.mjs');
const cli = (args, cwd) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });

function project(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'design-check-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test('script: prints file:line, rule, reason and the part, exits 1; 0 when clean', (t) => {
  const dir = project(t, { 'p/manifest.json': '{}', 'p/src/main.ts': 'el.createEl("button");\n', 'clean/app.md': 'x', 'clean/view.js': 'export default 1;\n' });
  const bad = cli(['p'], dir);
  assert.equal(bad.status, 1, bad.stderr);
  assert.match(bad.stdout, /^p\/src\/main\.ts:1 {2}control {2}.* -> .*ui\.button.* {2}\[design-system page=components section=buttons\]$/m);
  assert.match(bad.stdout, /1 finding in 1 file/);
  const ok = cli(['clean'], dir);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /0 findings/);
});

test('script: --json, --kind, several folders, ignored findings, symlinked folders left alone', (t) => {
  const dir = project(t, {
    'a/view.css': '.mod-cta { opacity: 1; }\n/* hel-ignore obsidian-class: mine */\n.mod-warning { opacity: 1; }\n',
    'b/x.js': 'new Notice("x");\n',
    'b/node_modules/m/i.js': 'new Notice("x");\n',
    'b/.cache/i.js': 'new Notice("x");\n',
    'outside/y.js': 'new Notice("y");\n',
  });
  symlinkSync(join(dir, 'outside'), join(dir, 'b/linked'));
  const r = cli(['a', 'b', '--json', '--kind', 'theme'], dir);
  assert.equal(r.status, 1, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.map((p) => [p.folder, p.kind, p.findings.map((f) => f.rule), p.ignored.length]), [['a', 'theme', ['obsidian-class'], 1], ['b', 'theme', [], 0]]);
  const b = JSON.parse(cli(['b', '--json'], dir).stdout);
  assert.deepEqual([b[0].kind, b[0].findings.map((f) => f.file)], ['code', ['x.js']]);
});

test('script: bad usage exits 2', (t) => {
  const dir = project(t, { 'a/x.js': '' });
  for (const args of [[], ['missing'], ['a', '--kind', 'nope'], ['a', '--kind'], ['a', '--fix'], ['a/x.js']]) {
    const r = cli(args, dir);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /Usage:|not a folder/);
  }
});

// ---- this repository ----

/** What must stay clean. The built apps are not listed: their files are marked as generated, so their sources are. */
const CLEAN = [
  'packages/community-hub', 'packages/plugin-studio', 'packages/design-system-app', 'templates/movie-tv', 'templates/work-home/setup/home-app',
  ...['catalog/plugins', 'packages/create-helenite/templates'].flatMap((dir) => readdirSync(join(root, dir)).filter((n) => !n.startsWith('.')).map((n) => `${dir}/${n}`)),
];

test('Plugin Studio, Design System, the catalog plugins and the templates report nothing', () => {
  const r = cli([...CLEAN, '--json'], root);
  const out = JSON.parse(r.stdout);
  assert.ok(out.every((p) => p.checked.length || p.folder.endsWith('/theme')), 'a folder with nothing checked proves nothing');
  assert.deepEqual(out.flatMap((p) => p.findings.map((f) => `${p.folder}/${f.file}:${f.line} ${f.rule} ${f.message}`)), []);
  assert.equal(r.status, 0, r.stderr);
  for (const p of out) for (const i of p.ignored) assert.ok(i.reason.length > 10, `${p.folder}/${i.file}:${i.line}`);
});

// ---- the projects the Check page offers ----

test('projects: apps, plugins and templates of a vault, each with a kind and a slug a link may hold', async () => {
  const { ROOTS, listGlob, projects } = await mod('projects.js');
  assert.ok(ROOTS.includes('Apps') && ROOTS.includes('extras/catalog/plugins'));
  const list = projects([
    'Apps/Reading List/app.md', 'Apps/reading-list/app.md', 'Apps/Reading List/view.js', 'Apps/notes.md', 'Apps/x/y/app.md',
    'Projects/mine/manifest.json', 'Projects/mine/src/main.ts', 'Projects/mine/node_modules/dep/manifest.json', 'Projects/skin/manifest.json', 'Projects/skin/theme.css',
    'extras/catalog/plugins/kanban/manifest.json', 'extras/templates/movie-tv/Apps/Media/app.md', 'extras/templates/movie-tv/99/view.js',
  ]);
  assert.deepEqual(list.map((p) => [p.folder, p.name, p.kind, p.slug]), [
    ['Apps/Reading List', 'Reading List', 'app', 'apps-reading-list'],
    ['Apps/reading-list', 'reading-list', 'app', 'apps-reading-list-2'],
    ['Projects/mine', 'mine', 'plugin', 'projects-mine'],
    ['Projects/skin', 'skin', 'theme', 'projects-skin'],
    ['extras/catalog/plugins/kanban', 'kanban', 'plugin', 'extras-catalog-plugins-kanban'],
    ['extras/templates/movie-tv', 'movie-tv', 'code', 'extras-templates-movie-tv'],
    ['extras/templates/movie-tv/Apps/Media', 'Media', 'app', 'extras-templates-movie-tv-apps-media'],
  ]);
  assert.equal(listGlob('Apps/Reading List'), 'Apps/Reading List/**');
  assert.equal(listGlob('Apps/My (old) app'), 'Apps/**');
  assert.equal(listGlob('(x)'), '**');
});

// ---- found in review ----

test('lines inside a template are the source lines, whatever its holes and escapes', () => {
  assert.deepEqual(js('el.innerHTML = `<ul>\n${items.map((i) =>\n  i.name\n).join("")}\n</ul>\n<button>x</button>`;'), ['control@6']);
  assert.deepEqual(js('el.innerHTML = `a\\n\\n\\n<button>x</button>`;'), ['control@1']);
  assert.deepEqual(js('el.style.cssText = `\n  margin: ${x}px;\n  color: #000;\n`;'), ['colour@3']);
  const ignored = run('view.js', 'el.innerHTML = `\n${a}\n<button>x</button>`; // hel-ignore control: ok');
  assert.deepEqual([ignored.findings, ignored.ignored.map((f) => f.line)], [[], [3]]);
});

test('big and hostile files are checked quickly, and one that cannot be read does not lose the rest', () => {
  const started = Date.now();
  const big = 'AAAA'.repeat(300_000);
  assert.deepEqual(css(`@font-face{src:url(data:font/woff2;base64,${big})}\n.a{--x:${big}}\n.b{color:#000}`), ['colour@3']);
  assert.deepEqual(css(`.a{--f:"${'A'.repeat(11_000_000)}"}\n.b{color:#000}`), ['colour@2']);
  js('var a=/*@__PURE__*/f(1);'.repeat(40_000));
  js('x=a>(b);'.repeat(40_000));
  css('/* c */.a{margin:0}'.repeat(20_000));
  css(`.a{${'& &{'.repeat(40)}${'}'.repeat(41)}`);
  assert.ok(Date.now() - started < 6000, `${Date.now() - started} ms`);
  const r = check({ kind: 'app', files: [{ path: 'deep.js', text: `a = ${'`${'.repeat(20_000)}` }, { path: 'ok.js', text: 'new Notice("x");' }] });
  assert.deepEqual([r.findings.map((f) => f.file), r.failed.map((f) => f.file), r.checked], [['ok.js'], ['deep.js'], ['ok.js']]);
});

test('kind and sources are decided by the files the app may read, so the page and the script agree', () => {
  assert.equal(kindOf(['manifest.json', 'theme.css', 'src/theme.scss']), 'theme');
  assert.equal(kindOf(['manifest.json', 'theme.css', 'src/App.svelte']), 'theme');
  assert.deepEqual(sources(['manifest.json', 'src/main.ts', 'esbuild.config.cjs', 'main.js']), ['manifest.json', 'src/main.ts']);
  assert.deepEqual(sources(['src/main.ts', 'vite.config.mts', 'main.js']), ['src/main.ts']);
  assert.deepEqual(sources(['src/a.scss', 'vite.config.js', 'view.js']), ['view.js']);
  for (const p of ['a.spec.ts', '__tests__/a.ts', 'src/__mocks__/a.ts']) assert.ok(!wanted(p), p);
});

test('JSX text and TypeScript operators do not swallow the code after them', () => {
  const tsx = (text) => found('view.tsx', text);
  assert.deepEqual(tsx('const a = <p>{done}/{total}<input className="hel-nope"/></p>;'), ['control@1', 'unknown@1']);
  assert.deepEqual(tsx('const a = <p>{done} / {total} <button>Go</button></p>;'), ['control@1']);
  assert.deepEqual(tsx("const a = <p>{name}'s <span className='hel-nope'>x</span></p>;"), ['unknown@1']);
  assert.deepEqual(tsx('const a = <p>// todo <button>Go</button></p>;'), ['control@1']);
  assert.deepEqual(tsx('const a = <p>/path <button>Go</button></p>;'), ['control@1']);
  assert.deepEqual(js('const r = width! / 2; el.style.color = "red"; const s = a / b;'), ['colour@1']);
  assert.deepEqual(js('const r = i++ / 2; el.addClass("hel-nope"); x = y / 2;'), ['unknown@1']);
  assert.deepEqual(found('a.ts', 'const className: string = "hel-nope";\nconst style: string = "color: red";\nel.querySelector<Array<HTMLElement>>(".hel-nope");'), ['unknown@1', 'colour@2', 'unknown@3']);
});

test('JSX numbers: only a whole value, and a weight is not a length', () => {
  const tsx = (text) => found('view.tsx', `const a = <div style={{ ${text} }} />;`);
  assert.deepEqual(tsx('fontWeight: 600'), ['font@1']);
  assert.deepEqual(tsx('padding: open ? 8 : 0'), ['spacing@1']);
  assert.deepEqual(tsx('paddingLeft: depth * 12, marginLeft: items[4], zIndex: 4, lineHeight: 2, width: 8'), []);
});

test('an input given its type afterwards', () => {
  assert.deepEqual(js('const input = document.createElement("input");\ninput.type = "file";'), []);
  assert.match(only('view.js', 'const box = el.createEl("input");\nbox.type = "checkbox";').use.text, /toggle/);
  assert.deepEqual(found('view.tsx', 'const a = <input type={"file"} />;'), []);
});

test('nested CSS says a thing once, where it is written', () => {
  assert.deepEqual(css('/* hel-ignore unknown: mine */\n.hel-mine {\n  .a { margin: 0 }\n  &:hover { margin: 0 }\n  @media (hover) { margin: 0 }\n}'), []);
  assert.deepEqual(css('.mod-cta {\n  @media (hover) { opacity: 1 }\n  &:hover { opacity: 1 }\n}', 'theme'), ['obsidian-class@1']);
  assert.deepEqual(css('.a {\n  & .mod-cta { opacity: 1 }\n}', 'theme'), ['obsidian-class@2']);
});

test('strings that only look like colours or markup pass', () => {
  assert.deepEqual(js('t.setPlaceholder("#123"); if (tag === "#bad") go(); switch (x) { case "#fab": break; }\ns.setDesc("Replaces <input> and <select> in your note");'), []);
  assert.deepEqual(js('const a = "#000";\nel.innerHTML = "<input type=text>";\nel.innerHTML = "Pick <select></select>";'), ['colour@1', 'control@2', 'control@3']);
  assert.deepEqual(css('.a { --my-layout: sidebar tan; }\n.b { --mine: red; }'), ['colour@2']);
});

test('ignore comments in a doc block and stacked on one another', () => {
  const block = run('view.js', '/**\n * hel-ignore control: needed\n */\nel.createEl("button");');
  assert.deepEqual([block.findings, block.ignored.length], [[], 1]);
  const stacked = run('view.css', '/* hel-ignore colour: brand */\n/* hel-ignore spacing: brand */\n.a { color: #000; padding: 8px; }');
  assert.deepEqual([stacked.findings, stacked.ignored.length], [[], 2]);
});

test('window-width: a @media query on the width is found in a plugin or app, not a container query or a theme', () => {
  assert.deepEqual(css('@media (max-width: 600px) {\n  .a { display: none; }\n}\n@media screen and (min-width: 40rem) { .b { display: grid; } }\n@media (width < 500px) { .c { display: none; } }'), ['window-width@1', 'window-width@4', 'window-width@5']);
  assert.deepEqual(css('@container (max-width: 600px) { .a { display: none; } }\n@media (prefers-reduced-motion: reduce) { .a { transition: none; } }\n@media print { .a { display: none; } }\n.b { max-width: 40rem; }'), []);
  assert.deepEqual(css('@media (max-width: 600px) { .a { display: none; } }', 'theme'), []);
  assert.match(only('view.css', '@media (max-width: 600px) { .a { display: none; } }').use.text, /@container/);
});

test('back: an app that draws its own Back fails, and the finding points to api.view.page and the tab', () => {
  const f = only('view.js', 'button(bar, { text: "Back", onClick: () => go(-1) });');
  assert.equal(f.rule, 'back');
  assert.match(f.message, /"Back"/);
  assert.match(f.use.text, /api\.view\.page/);
  assert.match(f.use.text, /tab's Back and Forward/);
  assert.deepEqual(js([
    'button(top, { text: "Back to list", icon: "arrow-left", onClick: exit });',
    'button(nav, { icon: "chevron-left", label: "Back", variant: "icon", onClick: () => router.back() });',
    'button(nav, { icon: "arrow-left", label: "Return", variant: "icon" });',
    'el.createEl("button", { text: "Go back" });',
    'el.innerHTML = `<button class="x">Back</button>`;',
    'ok.addEventListener("click", () => history.back());',
    'ctx.back();',
  ].join('\n')), ['back@1', 'back@2', 'back@2', 'back@3', 'back@4', 'control@4', 'back@5', 'control@5', 'back@6', 'back@7']);
  assert.deepEqual(found('view.jsx', 'const B = () => <div><button onClick={() => go({})}>Back to list</button></div>;'), ['back@1', 'control@1']);
});

test('tooltip: a tooltip drawn by hand fails, in an app or a plugin, and the finding points to the design system\'s', () => {
  const f = only('view.js', 'tip.setAttribute("role", "tooltip");');
  assert.equal(f.rule, 'tooltip');
  assert.match(f.use.text, /showTooltip/);
  assert.match(f.use.text, /setTooltip/);
  assert.deepEqual(js('const el = createEl("div", { attr: { role: "tooltip" } });\nconst o = { "role": "tooltip" };'), ['tooltip@1', 'tooltip@2']);
  assert.deepEqual(found('view.jsx', 'const T = ({ text }) => <div className="x" role="tooltip">{text}</div>;'), ['tooltip@1']);
  assert.deepEqual(css('.home-tip { position: fixed; z-index: 1000; }\n.card .my_tooltip { position: absolute; }\n.row-tips { position: fixed; }'), ['tooltip@1', 'tooltip@2', 'tooltip@3']);
  assert.deepEqual(found('styles.css', '.my-tip { position: fixed; }', 'plugin'), ['tooltip@1']);
});

test('tooltip: the design system\'s own classes, unplaced or other names, a theme and one kept with a reason pass', () => {
  assert.deepEqual(css([
    '.tooltip { position: fixed; }',
    '.hel-tooltip { position: fixed; }',
    '.home-tip { color: var(--text-muted); }',
    '.tipsy, .tooltip-text { position: absolute; }',
    '/* hel-ignore tooltip: a drag ghost that follows the pointer, not hover text */',
    '.drag-tip { position: fixed; }',
  ].join('\n')).filter((f) => f.startsWith('tooltip')), []);
  assert.deepEqual(js('el.setAttribute("role", "dialog");\nconst tooltip = "tooltip";\nsetTooltip(el, "Save");\nel.title = "tooltip";'), []);
  assert.deepEqual(css('.my-tip { position: fixed; }', 'theme'), []);
});

test('back: other buttons, text that only starts with Back, pagers, one kept with a reason, and plugins pass', () => {
  assert.deepEqual(js([
    'button(bar, { text: "Next", icon: "chevron-right" });',
    'button(bar, { text: "Backup", icon: "save" });',
    'button(bar, { text: "Today", label: "Back to this month" });',
    'button(bar, { text: "Previous", icon: "chevron-left" });',
    'const back = 2; label("Back");',
    'api.view.page({ id: "x" });',
    'button(nav, { icon: "chevron-left", label: "Previous month", variant: "icon" });',
    'button(nav, { icon: "arrow-left", label: "Earlier", variant: "icon" });',
    '// hel-ignore back: moves the selection left in a grid, not to another screen',
    'button(nav, { icon: "arrow-left", label: "Move left", variant: "icon" });',
  ].join('\n')), []);
  assert.deepEqual(found('main.ts', 'ui.button(el, { text: "Back", onClick: close });', 'plugin'), []);
});

test('projects: a switch between projects built by hand fails, and the finding names the part to use', () => {
  const lists = [
    'ui.segmented(bar, { value: "me", options: [{ value: "me", text: "You" }, { value: "here", text: "This project" }], onChange });',
    'ui.dropdown(bar, { options: [{ value: "here", text: "This vault" }, { value: "all", text: "All vaults" }] });',
    'const SCOPES = [{ value: "here", text: "This project" }, { value: "all", text: "All projects" }];',
    'row.addDropdown((d) => d.addOption("all", "All vaults").addOption("some", "Some"));',
    'row.addDropdown((d) => d.addOptions({ mine: "Yours", here: "This project" }));',
    'ui.segmented(bar, { options: ["This project", "Everywhere"].map((text) => ({ value: text, text })) });',
    'ui.toggle(bar, { value: all, label: "All projects", onChange });',
    'new Setting(el).setName("All vaults").setDesc("x").addToggle((t) => t.setValue(true));',
    'ui.settings.scopeBar(el, { editingDefaults: false, onChange });',
  ];
  assert.deepEqual(js(lists.join('\n'), 'plugin').filter(projectRule), lists.map((_, i) => `projects@${i + 1}`));
  const one = (code, kind = 'plugin') => { const all = run('view.js', code, kind).findings.filter((f) => f.rule === 'projects'); assert.equal(all.length, 1); return all[0]; };
  const use = (code, kind) => one(code, kind).use;
  assert.match(use(lists[2]).text, /ui\.projectFilter/);
  assert.deepEqual(use(lists[2]).ds, { page: 'components', section: 'project-filter' });
  assert.match(use(lists[2], 'app').text, /projectFilter from \.\/ui-kit\.js/);
  assert.match(use(lists[0]).text, /helenite\.settings/);
  assert.match(use(lists[3]).text, /ui\.settings\.vaultScope/);
  assert.match(use(lists[7]).text, /ui\.settings\.vaultScope/);
  assert.match(one(lists[8]).message, /retired/);
  assert.deepEqual(found('view.jsx', 'const F = () => <Segmented options={[{ value: "a", text: "This vault" }, { value: "b", text: "All vaults" }]} />;').filter(projectRule), ['projects@1']);
});

test('projects: the parts, one such word among others, a choice list, other names and one kept with a reason pass', () => {
  assert.deepEqual(js([
    'ui.projectFilter(bar, { project: "This project", value: "all", onChange });',
    'ui.projectFilter(bar, { readOnly: true });',
    'ui.settings.onlyHere(row, { project: "Garden", on: true, all: "Name", onChange });',
    'ui.settings.vaultScope(card.body, { value: "all", vaults, onChange });',
    'ui.segmented(bar, { options: [{ value: "you", text: "You" }, { value: "agent", text: "Agent" }] });',
    'ui.dropdown(bar, { options: [{ value: "all", text: "All projects" }, { value: "a", text: "Garden" }] });',
    'ui.dropdown(bar, { options: [{ value: "v", text: "This vault" }, { value: "f", text: "This folder" }] });',
    'const WHERE = [{ value: "v", text: "This vault", detail: "For its notes." }, { value: "h", text: "All vaults", detail: "For any." }];',
    'const rows = [{ text: "This vault" }, { text: "All vaults" }];',
    'ui.toggle(bar, { value: true, label: "Open on startup" });',
    'new Setting(el).setName("This project")',
    'new Setting(el).setName("Wrap lines").addToggle((t) => t.setValue(true));',
    'if (who === "You" || who === "This project") ui.notice("All projects");',
    'this.scopeBar(el);',
    '// hel-ignore projects: it picks where a file is saved, not what is shown',
    'ui.dropdown(bar, { options: [{ value: "v", text: "This vault" }, { value: "a", text: "All vaults" }] });',
  ].join('\n'), 'plugin').filter(projectRule), []);
});

test('words: text people read says project, not vault', () => {
  assert.deepEqual(js([
    'new Notice("This vault is closed");', 'row.setName("Vault folder");', 'el.createDiv({ text: `${n} vaults share it` });',
  ].join('\n'), 'plugin').filter((f) => f.startsWith('words')), ['words@1', 'words@2', 'words@3']);
  assert.deepEqual(js([
    'const id = "vault-switcher:open"; const scope = "fs:vault";', 'console.warn("the vault did not load");',
    'ui.notice("Import your Obsidian vault first");', 'const p = `<vault>/Apps/x`;', 'if (mode === "this vault") run();',
  ].join('\n'), 'plugin'), []);
  assert.deepEqual(found('manifest.json', '{\n  "id": "vault-x",\n  "description": "Files in your vault."\n}', 'plugin'), ['words@3']);
});
