// For comparison only (HELENITEEX-54): docs/site drawn by Starlight. The words are converted first, so the sidebar and
// the pages always match docs.json.
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { convert, mintlifySource } from './scripts/convert.mjs';

const site = convert();

export default defineConfig({
  redirects: { '/': site.first },
  integrations: [
    mintlifySource(),
    starlight({
      title: site.title,
      sidebar: site.sidebar,
      customCss: ['./src/generated/accent.css', './src/styles/mintlify.css'],
      favicon: '/favicon.svg',
    }),
  ],
  vite: {
    resolve: { alias: { '@mintlify': fileURLToPath(new URL('./src/components/index.ts', import.meta.url)) } },
  },
});
