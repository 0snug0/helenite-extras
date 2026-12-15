import { start } from './start.mjs';
import { write } from './write.mjs';
import { agents } from './agents.mjs';
import { ship } from './ship.mjs';
import { build } from './build.mjs';

export const SHOTS = [...start, ...write, ...agents, ...ship, ...build];
