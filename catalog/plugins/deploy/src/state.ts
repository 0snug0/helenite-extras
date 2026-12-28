// What is online, kept in the project's config folder as deploy.json: no secret is in it.
import fs from 'node:fs';
import path from 'node:path';
import type { Online } from './providers/types';

const FILE = 'deploy.json';

export interface State {
  all(): Online[];
  get(id: string): Online | undefined;
  add(o: Online): Promise<void>;
  drop(id: string): Promise<void>;
  save(): Promise<void>;
}

const usable = (o: any): o is Online =>
  !!o && typeof o === 'object' && [o.id, o.provider, o.account, o.project, o.url, o.source?.folder, o.source?.name].every((v) => typeof v === 'string') && typeof o.made === 'object' && typeof o.marks === 'object';

/** Throws when the file is there but damaged: taking it for "nothing online" would lose track of what is. */
export function openState(root: string, configDir: string): State {
  const file = path.join(root, configDir, FILE);
  let online: Online[] = [];
  if (fs.existsSync(file)) {
    let read: any;
    try {
      read = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {}
    if (read?.version !== 1 || !Array.isArray(read.online) || !read.online.every(usable)) throw new Error(`${configDir}/${FILE}, the list of what is online, is damaged or from a newer version. Nothing was changed.`);
    online = read.online;
  }
  const save = async () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, online }, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(tmp, file);
  };
  return {
    all: () => online,
    get: (id) => online.find((o) => o.id === id),
    add: (o) => (online.push(o), save()),
    drop: (id) => ((online = online.filter((o) => o.id !== id)), save()),
    save,
  };
}
