// Reads docs/site (never writes there) and writes what Starlight needs into this package's git-ignored folders:
//   src/content/docs/   one .mdx per page in docs.json
//   src/generated/      accent.css, from the primary colour in docs.json
//   public/             the images and a favicon
// It runs as an Astro integration (astro.config.mjs), so `compare` and `compare:build` always start from the current words.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accentCss, convertPage, faviconSvg, pageIds, sidebarOf, slugOf } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const PACKAGE = join(here, '..');
export const SOURCE = join(PACKAGE, '..', '..', 'docs', 'site');
const CONTENT = join(PACKAGE, 'src', 'content', 'docs');
const GENERATED = join(PACKAGE, 'src', 'generated');
const PUBLIC = join(PACKAGE, 'public');

export function readDocs(source = SOURCE) {
  return JSON.parse(readFileSync(join(source, 'docs.json'), 'utf8'));
}

function writePage(id, source = SOURCE) {
  const from = join(source, `${id}.mdx`);
  if (!existsSync(from)) throw new Error(`docs.json lists "${id}", but ${relative(process.cwd(), from)} does not exist`);
  const to = join(CONTENT, `${id}.mdx`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, convertPage(readFileSync(from, 'utf8')));
}

/** Convert everything. Returns what astro.config.mjs needs: the title, the sidebar and the first page's address. */
export function convert(source = SOURCE) {
  const docs = readDocs(source);
  const ids = pageIds(docs);
  for (const dir of [CONTENT, GENERATED, PUBLIC]) rmSync(dir, { recursive: true, force: true });
  for (const id of ids) writePage(id, source);
  mkdirSync(GENERATED, { recursive: true });
  writeFileSync(join(GENERATED, 'accent.css'), accentCss(docs.colors?.primary));
  mkdirSync(PUBLIC, { recursive: true });
  if (existsSync(join(source, 'images'))) cpSync(join(source, 'images'), join(PUBLIC, 'images'), { recursive: true });
  writeFileSync(join(PUBLIC, 'favicon.svg'), faviconSvg(docs.colors?.primary));
  return { title: docs.name ?? 'Docs', sidebar: sidebarOf(docs), first: `/${slugOf(ids[0] ?? '')}/`, pages: ids.length };
}

/** The Astro integration: in dev, a saved page or image in docs/site is converted again, and docs.json restarts the server. */
export function mintlifySource(source = SOURCE) {
  return {
    name: 'mintlify-source',
    hooks: {
      'astro:config:setup': ({ addWatchFile, logger }) => {
        addWatchFile(join(source, 'docs.json'));
        logger.info(`reading ${relative(process.cwd(), source) || '.'}`);
      },
      'astro:server:setup': ({ server, logger }) => {
        server.watcher.add(source);
        const again = (file) => {
          if (!file.startsWith(source + sep)) return;
          const rel = relative(source, file).split(sep).join('/');
          try {
            if (rel.endsWith('.mdx')) {
              const id = rel.slice(0, -'.mdx'.length);
              if (pageIds(readDocs(source)).includes(id)) writePage(id, source);
            } else if (rel.startsWith('images/')) {
              cpSync(file, join(PUBLIC, rel));
            }
          } catch (e) {
            logger.error(String(e.message ?? e));
          }
        };
        server.watcher.on('change', again);
        server.watcher.on('add', again);
      },
    },
  };
}
