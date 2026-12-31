#!/usr/bin/env node
// Stands in for macOS's `security`: the keychain is the file FAKE_KEYCHAIN names. Its arguments are kept too.
import fs from 'node:fs';

const file = process.env.FAKE_KEYCHAIN;
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
s.calls.push(args.join(' '));
let code = 0;
if (args[0] === '-i') {
  const m = /^add-generic-password -U -a "([^"]+)" -s "([^"]+)" -w "([^"]+)"\n$/.exec(fs.readFileSync(0, 'utf8'));
  // The real one ends well also when it could not.
  if (m && !s.locked) s.items[`${m[1]} ${m[2]}`] = m[3];
} else {
  const item = s.items[`${args[2]} ${args[4]}`];
  if (item) process.stdout.write(`${item}\n`);
  else code = 44;
}
fs.writeFileSync(file, JSON.stringify(s));
process.exit(code);
