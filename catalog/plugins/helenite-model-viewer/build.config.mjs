// Extra esbuild options for this plugin (scripts/build-plugin.mjs). three.js is built in minified, and its licence, and
// that of the zip reader it includes, stay at the top of the built file.
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const three = realpathSync(join(dirname(fileURLToPath(import.meta.url)), 'node_modules/three'));
const text = [
  'Includes three.js (https://github.com/mrdoob/three.js).',
  readFileSync(join(three, 'LICENSE'), 'utf8').trim(),
  'Includes fflate (https://github.com/101arrowz/fflate), MIT License, Copyright (c) 2023 Arjun Barrett.',
];

export default { minify: true, sourcemap: false, banner: { js: `/*!\n${text.join('\n\n').replaceAll('*/', '* /')}\n*/` } };
