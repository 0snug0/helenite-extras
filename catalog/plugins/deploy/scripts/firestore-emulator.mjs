// Runs a command with Google's Firestore emulator beside it, so the access rules are tested as Firestore reads them:
//   node scripts/firestore-emulator.mjs npx vitest run test/rules.test.ts
// It needs Java 21. The emulator is the one Firebase's own tool downloads, checked against its published hash.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const VERSION = '1.22.0';
const SHA256 = '9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c';
const URL = `https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v${VERSION}.jar`;

const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error('Name the command to run.');
const jar = path.join(os.tmpdir(), `cloud-firestore-emulator-v${VERSION}.jar`);
const good = (bytes) => createHash('sha256').update(bytes).digest('hex') === SHA256;
if (!fs.existsSync(jar) || !good(fs.readFileSync(jar))) {
  const bytes = Buffer.from(await (await fetch(URL)).arrayBuffer());
  if (!good(bytes)) throw new Error('The downloaded emulator is not the expected file.');
  fs.writeFileSync(jar, bytes);
}
const port = await new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});
const emulator = spawn('java', ['-jar', jar, '--host', '127.0.0.1', '--port', String(port)], { stdio: ['ignore', 'ignore', 'inherit'] });
emulator.on('error', () => (console.error('Java is needed to run the Firestore emulator.'), process.exit(1)));
process.on('exit', () => emulator.kill());

const FIRESTORE_EMULATOR_HOST = `127.0.0.1:${port}`;
for (let tries = 0; !(await fetch(`http://${FIRESTORE_EMULATOR_HOST}`).then((r) => r.ok, () => false)); tries++) {
  if (tries > 120 || emulator.exitCode !== null) throw new Error('The Firestore emulator did not start.');
  await new Promise((r) => setTimeout(r, 500));
}
const child = spawn(command, args, { stdio: 'inherit', env: { ...process.env, FIRESTORE_EMULATOR_HOST } });
child.on('exit', (code) => process.exit(code ?? 1));
