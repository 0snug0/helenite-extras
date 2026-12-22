// The made-up vault the `reactive` video is filmed in: invented books, one note, and the Reading tracker app.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { uiKitBundle } from '../../packages/create-helenite/assets.mjs';
import { paths } from '../docs-screenshots/app.mjs';

export const APP_ID = 'reading-tracker';
export const NOTE = 'Reading log.md';

const BOOKS = [
  ['The Quiet Orchard', 'R. Vale', 'Reading'],
  ['A Year of Small Boats', 'I. Moor', 'Next'],
  ['Field Notes on Moss', 'T. Fern', 'Done'],
  ['The Lamplighter\'s Atlas', 'O. Quill', 'Reading'],
  ['Salt and Slow Water', 'M. Harrow', 'Done'],
  ['Eleven Kinds of Rain', 'P. Wren', 'Next'],
  ['The Clockmaker\'s Garden', 'S. Alder', 'Done'],
  ['Letters to a Lighthouse', 'E. Thorne', 'Next'],
];

const write = (root, file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), typeof text === 'string' ? text : `${JSON.stringify(text, null, 2)}\n`);
};

/** `scheme` is "light" or "dark": Obsidian's names for the two base themes are moonstone and obsidian. */
export async function makeVault(work, scheme) {
  const p = paths(work);
  const config = {
    app: { livePreview: true, defaultViewMode: 'source' },
    appearance: { theme: scheme === 'dark' ? 'obsidian' : 'moonstone' },
  };
  BOOKS.forEach(([title, author, status], i) => write(p.vault, `Books/${title}.md`, `---\nauthor: ${author}\nstatus: ${status}\norder: ${i + 1}\n---\n`));
  // No heading: Helenite shows the file's name above the text.
  write(p.vault, NOTE, 'What I am reading this winter, and what comes next.\n\n');
  write(p.vault, '.helenite/config.json', config);
  const app = join(p.vault, 'Apps/Reading tracker');
  cpSync(fileURLToPath(new URL('app', import.meta.url)), app, { recursive: true });
  writeFileSync(join(app, 'ui-kit.js'), await uiKitBundle());
  mkdirSync(p.bin, { recursive: true });
  return p;
}
