// Extra esbuild options for this plugin (scripts/build-plugin.mjs): no source map, and Prism's licence stays in the built file.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const prism = join(dirname(fileURLToPath(import.meta.url)), 'node_modules/prismjs');
const text = ['Includes Prism (https://github.com/PrismJS/prism).', readFileSync(join(prism, 'LICENSE'), 'utf8').trim()];

export default { minify: true, sourcemap: false, banner: { js: `/*!\n${text.join('\n\n')}\n*/` } };
