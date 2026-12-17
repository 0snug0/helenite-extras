// Bundles the extension into dist/: load that folder unpacked in Chrome (chrome://extensions, Developer mode).
import { build } from 'esbuild';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');
await mkdir(out, { recursive: true });
await build({
  entryPoints: ['background', 'content', 'learn-content', 'options', 'popup'].map((n) => join(root, `src/${n}.ts`)),
  outdir: out,
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  logLevel: 'warning',
});
await copyFile(join(root, 'manifest.json'), join(out, 'manifest.json'));
for (const f of await readdir(join(root, 'static'))) await copyFile(join(root, 'static', f), join(out, f));
console.log('built usage-tracker extension');
