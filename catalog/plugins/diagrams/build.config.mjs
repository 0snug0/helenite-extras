// Extra esbuild options for this plugin (scripts/build-plugin.mjs). Mermaid is large: 2.5 MB minified, and many times that
// with a source map. Its licence, and the notices for the code it includes, stay at the top of the built file.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mermaid = realpathSync(join(dirname(fileURLToPath(import.meta.url)), 'node_modules/mermaid'));
const parts = join(mermaid, '../@mermaid-js');
const notices = [mermaid, ...readdirSync(parts).sort().map((name) => join(parts, name))]
  .map((dir) => join(dir, 'THIRD_PARTY_NOTICES'))
  .filter((file) => existsSync(file))
  .map((file) => readFileSync(file, 'utf8').trim());
const text = ['Includes Mermaid (https://github.com/mermaid-js/mermaid).', readFileSync(join(mermaid, 'LICENSE'), 'utf8').trim(), ...new Set(notices)];

export default { minify: true, sourcemap: false, banner: { js: `/*!\n${text.join('\n\n').replaceAll('*/', '* /')}\n*/` } };
