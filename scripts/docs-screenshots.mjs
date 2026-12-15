#!/usr/bin/env node
// Takes the docs' screenshots in a throwaway Helenite with a made-up vault (see scripts/docs-screenshots/README.md).
//   node scripts/docs-screenshots.mjs [name…]   only the shots whose "<tab>/<name>" contains one of the words
//   --list       print the shots     --attach     use an instance already listening on the port
//   --keep       leave the instance and its folder behind     --out <dir>   write somewhere else
import { mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { launch } from './docs-screenshots/app.mjs';
import { makeDemo } from './docs-screenshots/demo.mjs';
import { Studio, IMAGES } from './docs-screenshots/studio.mjs';
import { SHOTS } from './docs-screenshots/shots/index.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1);
const value = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const [list, attach, keep] = [flag('--list'), flag('--attach'), flag('--keep')];
const out = value('--out');
const port = Number(value('--port') ?? 9333);
const picked = SHOTS.filter((s) => !args.length || args.some((a) => s.name.includes(a)));

if (list) {
  console.log(picked.map((s) => s.name).join('\n'));
  process.exit(0);
}

// Shots marked `fresh` need an instance that has never been set up, so each group gets its own.
const failed = [];
for (const fresh of [true, false]) {
  const group = picked.filter((s) => !!s.fresh === fresh);
  if (!group.length) continue;
  const work = attach ? null : mkdtempSync('/tmp/hdocs-'); // short: the agent service's socket path has a length limit
  const app = attach ? null : (makeDemo(work), launch(work, { port }));
  const studio = new Studio(port, out ? resolve(out) : IMAGES);
  studio.work = work;
  try {
    await studio.open({ setup: fresh });
    for (const shot of group) {
      try {
        if (!shot.keepLayout) await studio.reset(shot.sides);
        await shot.run(studio, shot.name);
        console.log(`ok    ${shot.name}`);
      } catch (e) {
        failed.push(shot.name);
        console.log(`FAIL  ${shot.name}: ${e.message}`);
      }
    }
  } finally {
    await app?.stop();
    if (work && !keep) rmSync(work, { recursive: true, force: true });
  }
  for (const s of studio.saved) console.log(`      ${s.name} ${s.width}x${s.height} ${Math.round(s.bytes / 1024)} KB`);
}
if (failed.length) console.log(`${failed.length} failed: ${failed.join(' ')}`);
process.exit(failed.length ? 1 : 0);
