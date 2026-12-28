// The file the stand-ins for command-line tools share. Two may run at once, so each has it to itself while it runs.
import fs from 'node:fs';

export function lock(file) {
  for (let tries = 0; ; tries++) {
    try {
      fs.mkdirSync(`${file}.lock`);
      return () => fs.rmSync(`${file}.lock`, { recursive: true, force: true });
    } catch (e) {
      if (e.code !== 'EEXIST' || tries > 2000) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
}
