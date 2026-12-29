// Extra esbuild options for this plugin (scripts/build-plugin.mjs). pdf.js is built in with the files it would otherwise
// load from beside itself: its worker, character maps, fonts and picture decoders. Their licences stay at the top.
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const pdfjs = realpathSync(join(dirname(fileURLToPath(import.meta.url)), 'node_modules/pdfjs-dist'));
const read = (path) => readFileSync(join(pdfjs, path));
const maps = readdirSync(join(pdfjs, 'cmaps')).filter((name) => name.endsWith('.bcmap')).map((name) => `cmaps/${name}`);

// Left out: the fonts pdf.js never asks for while it may use the system's (all but these two), the colour profile reader
// (it needs the worker to fetch) and the script engine (scripts in a PDF never run).
const PACKS = {
  worker: ['build/pdf.worker.min.mjs'],
  cmaps: maps,
  fonts: ['standard_fonts/FoxitSymbol.pfb', 'standard_fonts/FoxitDingbats.pfb'],
  openjpeg: ['wasm/openjpeg.wasm'],
  jbig2: ['wasm/jbig2.wasm'],
};

/** A pack, before gzip: the length of its list (4 bytes), the list of [name, size], then the files. Read by src/pack.ts. */
function pack(paths) {
  const files = paths.map((path) => [path.split('/').pop(), read(path)]);
  const list = Buffer.from(JSON.stringify(files.map(([name, data]) => [name, data.length])));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(list.length);
  return gzipSync(Buffer.concat([size, list, ...files.map(([, data]) => data)]), { level: 9 }).toString('base64');
}

const packs = {
  name: 'pdf-packs',
  setup(build) {
    build.onResolve({ filter: /^pack:/ }, ({ path }) => ({ path: path.slice(5), namespace: 'pack' }));
    build.onLoad({ filter: /.*/, namespace: 'pack' }, ({ path }) => ({ contents: pack(PACKS[path]), loader: 'text' }));
  },
};

const licence = (name, ...files) => [name, ...files.map((file) => read(file).toString('utf8').trim())];
const text = [
  ...licence('Includes PDF.js (https://github.com/mozilla/pdf.js), Copyright Mozilla Foundation.', 'LICENSE'),
  ...licence('Includes the character maps of Adobe CMap Resources.', 'cmaps/LICENSE'),
  ...licence('Includes fonts by Foxit.', 'standard_fonts/LICENSE_FOXIT'),
  ...licence('Includes OpenJPEG.', 'wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_PDFJS_OPENJPEG'),
  ...licence('Includes the JBIG2 decoder of PDFium.', 'wasm/LICENSE_JBIG2', 'wasm/LICENSE_PDFJS_JBIG2'),
];

export default {
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  // The library asks where it was loaded from only when it runs in Node.
  define: { 'import.meta.url': '""' },
  plugins: [packs],
  banner: { js: `/*!\n${text.join('\n\n').replaceAll('*/', '* /')}\n*/` },
};
