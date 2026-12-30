// The page's own code and styles go inside main.js as text: a plugin is one file, and what it puts online is made on the
// user's computer. `page:firebase.js` is src/web/firebase.ts bundled for a browser; `page:helenite.css` is the web styles.
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webStyles } from '../../../packages/create-helenite/assets.mjs';

const here = dirname(fileURLToPath(import.meta.url));

export async function pageScript(name) {
  const out = await build({
    entryPoints: [join(here, `src/web/${name}.ts`)],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    write: false,
    legalComments: 'none',
    logLevel: 'warning',
    external: ['npm:*'], // fetched by Supabase, for an Edge Function
  });
  return out.outputFiles[0].text;
}

const pageFiles = {
  name: 'page-files',
  setup(b) {
    b.onResolve({ filter: /^page:/ }, (a) => ({ path: a.path.slice('page:'.length), namespace: 'page' }));
    b.onLoad({ filter: /.*/, namespace: 'page' }, async (a) => ({
      contents: a.path === 'helenite.css' ? webStyles() : await pageScript(a.path.replace(/\.js$/, '')),
      loader: 'text',
    }));
  },
};

export default { plugins: [pageFiles] };
