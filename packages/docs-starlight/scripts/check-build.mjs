// After `astro build`: every page in docs.json must be in dist/, and so must the search index. Exits 1 with the list of
// what is missing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PACKAGE, readDocs } from './convert.mjs';
import { pageIds, slugOf } from './lib.mjs';

const dist = join(PACKAGE, 'dist');
const ids = pageIds(readDocs());
const missing = ids.filter((id) => !existsSync(join(dist, slugOf(id), 'index.html')));
if (!existsSync(join(dist, 'pagefind', 'pagefind.js'))) missing.push('pagefind (the search index)');

if (missing.length) {
  console.error(`Missing from the Starlight build:\n${missing.map((m) => `  ${m}`).join('\n')}`);
  process.exit(1);
}
console.log(`ok: all ${ids.length} pages in docs.json were built, with the search index`);
