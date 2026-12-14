// Each create-helenite template, end to end: scaffold, build, the design-system check, the registry's checks, and
// `--submit` opening the pull request, with nothing edited by hand. `gh` is a stand-in that records what it is asked
// (test/fake-gh.mjs) and GitHub and the Hub are answered here, so no pull request is ever opened and nothing is fetched.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { submit } from '../packages/create-helenite/submit.mjs';
import { fakeGh } from './fake-gh.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'packages/create-helenite/bin.mjs');
const SUBMIT = 'npx -y create-helenite@latest --submit .';
// Where `pnpm install` put what a scaffolded project asks for: the workspace packages that depend on the same things.
const HOMES = ['packages/create-helenite', 'packages/helenite-docs-app', 'packages/helenite-site-app', 'packages/community-hub', '.'].map((p) => join(root, p));
const installed = existsSync(join(root, 'node_modules/esbuild'));

/** The folder of an installed package, found from the workspace packages; null when none has it. */
function packageDir(name) {
  for (const home of HOMES) {
    const at = join(home, 'node_modules', name);
    if (existsSync(join(at, 'package.json'))) return realpathSync(at);
  }
  return null;
}

/**
 * Stands in for `npm install`, which needs the network: links every dependency the project's package.json names to
 * the copy this workspace has, and `vite` into .bin. A `file:` dependency is linked to the folder it names.
 */
function linkDependencies(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const modules = join(dir, 'node_modules');
  for (const [name, spec] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    // Types only: the build leaves `obsidian` to the app (build.mjs marks it external).
    if (name === 'obsidian') continue;
    const from = spec.startsWith('file:') ? spec.slice('file:'.length) : packageDir(name);
    assert.ok(from && existsSync(from), `${name} (${spec}) is not installed in this workspace`);
    mkdirSync(dirname(join(modules, name)), { recursive: true });
    symlinkSync(from, join(modules, name));
  }
  const vite = packageDir('vite');
  if (vite && pkg.devDependencies?.vite) {
    mkdirSync(join(modules, '.bin'), { recursive: true });
    const { bin: bins } = createRequire(join(vite, 'package.json'))('./package.json');
    symlinkSync(join(vite, typeof bins === 'string' ? bins : bins.vite), join(modules, '.bin/vite'));
  }
}

/** GitHub and the Hub for a project that is not listed yet and has a release with `assets`. Any other address throws. */
function fetcher(assets) {
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    const answer = (body, status = 200) => ({ status, ok: status < 400, json: async () => body });
    if (url.startsWith('https://raw.githubusercontent.com/0snug0/helenite-extras/main/registry/')) return answer(null, 404);
    if (url.endsWith('community-ids.json')) return answer([]);
    if (url === 'https://api.github.com/repos/sam/probe/releases?per_page=20') return answer([{ tag_name: 'v0.1.0', assets: assets.map((name) => ({ name })) }]);
    throw new Error(`not stood in for: ${url}`);
  };
  return { fetch, asked };
}

const TEMPLATES = {
  plugin: { kind: 'plugin', id: 'probe', assets: ['manifest.json', 'main.js', 'styles.css'], built: 'dist/main.js' },
  theme: { kind: 'theme', id: 'probe', assets: ['manifest.json', 'theme.css'] },
  app: { kind: 'app', id: 'probe', assets: ['app.md', 'view.js', 'view.css'] },
  'app-pages': { kind: 'app', id: 'probe', assets: ['app.md', 'view.js', 'view.css'] },
  'app-vite': { kind: 'app', id: 'probe', assets: ['app.md', 'view.js', 'view.css'], built: 'build/view.js' },
  'app-docs': { kind: 'app', id: 'probe', assets: ['app.md', 'view.js', 'view.css'], built: 'build/view.js' },
  'app-site': { kind: 'app', id: 'probe', assets: ['app.md', 'view.js', 'view.css'], built: 'build/view.js' },
};

test('the templates tested here are the ones create-helenite offers', () => {
  const offered = /const TEMPLATES = \[([^\]]+)\]/.exec(readFileSync(bin, 'utf8'))[1].split(',').map((s) => s.trim().slice(1, -1));
  assert.deepEqual(Object.keys(TEMPLATES).sort(), offered.sort());
});

for (const [template, want] of Object.entries(TEMPLATES)) {
  test(`${template}: scaffold, build, checks and submit, with no hand edits`, { skip: !installed && 'run pnpm install' }, async (t) => {
    const work = mkdtempSync(join(tmpdir(), `template-${template}-`));
    t.after(() => rmSync(work, { recursive: true, force: true }));
    const dir = join(work, 'Apps/Probe');

    // Scaffold, as the docs say.
    execFileSync(process.execPath, [bin, dir, '--template', template, '--name', 'Probe', '--packages', 'local'].slice(0, want.built ? undefined : -2), { stdio: 'pipe' });
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.submit, SUBMIT);
    assert.equal(pkg.scripts.publish, undefined, 'npm runs a "publish" script on its own');

    // Build.
    if (want.built) {
      linkDependencies(dir);
      const built = spawnSync('npm', ['run', 'build'], { cwd: dir, encoding: 'utf8' });
      assert.equal(built.status, 0, `${built.stdout}${built.stderr}`);
      assert.ok(existsSync(join(dir, want.built)), want.built);
    } else assert.equal(pkg.scripts.build, undefined);

    // The design-system check.
    const design = spawnSync(process.execPath, [join(root, 'scripts/design-check.mjs'), dir], { encoding: 'utf8' });
    assert.equal(design.status, 0, `${design.stdout}${design.stderr}`);

    // The registry's checks, then the pull request through the stand-in gh.
    const gh = fakeGh(t);
    const { fetch } = fetcher(want.assets);
    const lines = [];
    const code = await submit(dir, { repo: 'sam/probe', category: 'Productivity' }, { fetch, log: (l) => lines.push(l), token: null, gh: gh.path, yes: true, wait: 0 });
    const out = lines.join('\n');
    assert.equal(code, 0, out);
    assert.doesNotMatch(out, /Failed:/);
    assert.match(out, /The pull request is open:\nhttps:\/\/github\.com\/0snug0\/helenite-extras\/pull\/1$/);

    const calls = gh.calls();
    assert.deepEqual(calls.map((c) => c.slice(0, 2).join(' ')), ['api user', 'repo fork', 'api repos/0snug0/helenite-extras/git/ref/heads/main', 'api repos/sam/helenite-extras/git/refs', 'api repos/sam/helenite-extras/contents/registry/probe.json?ref=registry-probe', 'api -X', 'pr create']);
    const put = calls[5];
    assert.deepEqual(put.slice(1, 4), ['-X', 'PUT', 'repos/sam/helenite-extras/contents/registry/probe.json']);
    assert.ok(put.includes('branch=registry-probe'));
    const entry = JSON.parse(Buffer.from(put.find((a) => a.startsWith('content=')).slice('content='.length), 'base64').toString('utf8'));
    assert.deepEqual({ id: entry.id, name: entry.name, kind: entry.kind, repo: entry.repo, author: entry.author, categories: entry.categories }, { id: want.id, name: 'Probe', kind: want.kind, repo: 'sam/probe', author: 'sam', categories: ['Productivity'] });
    assert.deepEqual(calls[6].slice(2, 8), ['--repo', '0snug0/helenite-extras', '--base', 'main', '--head', 'sam:registry-probe']);
  });
}
