#!/usr/bin/env node
// Films the `reactive` demo video in a throwaway Helenite with a made-up vault (scripts/docs-screenshots/app.mjs starts
// it hidden from your own Helenite: its own HOME, user data and vault). Run by hand on a Mac, never in CI:
//
//   node scripts/demo-reactive.mjs            docs/brand/demos/reactive-light.mp4 and reactive-dark.mp4
//   --only light|dark    one of them          --out <dir>   write somewhere else
//   --keep               leave the frames and the vault behind, and say where     --port <n>   first DevTools port (9341)
//
// It needs Helenite in /Applications (or HELENITE_APP=/path/to/Helenite.app) and `ffmpeg` on the PATH.
import { mkdtempSync, rmSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { encode } from '../packages/demos/scripts/encode.mjs';
import { launch } from './docs-screenshots/app.mjs';
import { Studio } from './docs-screenshots/studio.mjs';
import { FPS, SIZE } from './demo-reactive/film.mjs';
import { arrange, shoot } from './demo-reactive/steps.mjs';
import { makeVault } from './demo-reactive/vault.mjs';

const { values: opts } = parseArgs({ options: { only: { type: 'string' }, out: { type: 'string' }, port: { type: 'string', default: '9341' }, keep: { type: 'boolean', default: false } } });
const SCHEMES = ['light', 'dark'];
if (opts.only && !SCHEMES.includes(opts.only)) throw new Error(`--only is one of ${SCHEMES.join(', ')}`);
const out = resolve(opts.out ?? fileURLToPath(new URL('../docs/brand/demos', import.meta.url)));

async function record(scheme, port) {
  const work = mkdtempSync('/tmp/hreact-'); // short: the agent service's socket path has a length limit
  let app;
  try {
    await makeVault(work, scheme);
    app = launch(work, { port });
    const studio = new Studio(port);
    await studio.open();
    await studio.size(SIZE.width, SIZE.height);
    await arrange(studio);
    const film = await shoot(studio, join(work, 'frames'));
    const file = join(out, `reactive-${scheme}.mp4`);
    const bytes = encode(join(work, 'frames/%05d.png'), file, { inputArgs: ['-framerate', String(FPS)] });
    console.log(`ok   ${relative(process.cwd(), file)}  ${(film.frames / FPS).toFixed(1)}s  ${(bytes / 1024).toFixed(0)} KB`);
    for (const m of film.marks) console.log(`     ${m.at.toFixed(1)}s  ${m.text}`);
  } finally {
    await app?.stop();
    if (opts.keep) console.log(`     kept ${work}`);
    else rmSync(work, { recursive: true, force: true });
  }
}

// Each has its own Helenite on its own port, so both are filmed at once.
await Promise.all((opts.only ? [opts.only] : SCHEMES).map((scheme, i) => record(scheme, Number(opts.port) + i)));
process.exit(0);
