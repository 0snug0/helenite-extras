// What is online, kept in the project's config folder as deploy.json: no secret is in it.
import fs from 'node:fs';
import path from 'node:path';
import type { Hosted } from './db/host';
import type { Online } from './providers/types';

const FILE = 'deploy.json';

export interface State {
  all(): Online[];
  get(id: string): Online | undefined;
  add(o: Online): Promise<void>;
  drop(id: string): Promise<void>;
  save(): Promise<void>;
  /** The databases of apps at a host, those moved away from and kept included. */
  readonly databases: Hosted[];
  /** Provider accounts on a paid plan, by their id. The others are on the free one. */
  readonly plans: Record<string, 'paid'>;
}

const usable = (o: any): o is Online =>
  !!o && typeof o === 'object' && [o.id, o.provider, o.account, o.project, o.url, o.source?.folder, o.source?.name].every((v) => typeof v === 'string') && typeof o.made === 'object' && typeof o.marks === 'object' &&
  (o.who === undefined || ['list', 'own', 'none'].includes(o.who)) &&
  (o.signedIn === undefined || ([o.signedIn?.client, o.signedIn?.callback, o.signedIn?.private].every((v) => typeof v === 'string') && Array.isArray(o.signedIn.people))) &&
  (o.domain === undefined || (typeof o.domain?.host === 'string' && typeof o.domain.zone?.id === 'string' && Array.isArray(o.domain.replaces)));

const usableDatabase = (d: any): d is Hosted =>
  !!d && typeof d === 'object' && [d.app, d.appName, d.host, d.account, d.project, d.place, d.name, d.address, d.state].every((v) => typeof v === 'string') && Array.isArray(d.keys) && typeof d.made === 'object';

/** Throws when the file is there but damaged: taking it for "nothing online" would lose track of what is. */
export function openState(root: string, configDir: string): State {
  const file = path.join(root, configDir, FILE);
  let online: Online[] = [];
  let databases: Hosted[] = [];
  let plans: Record<string, 'paid'> = {};
  if (fs.existsSync(file)) {
    let read: any;
    try {
      read = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {}
    if (read?.version !== 1 || !Array.isArray(read.online) || !read.online.every(usable) || !(read.databases ?? []).every?.(usableDatabase)) throw new Error(`${configDir}/${FILE}, the list of what is online, is damaged or from a newer version. Nothing was changed.`);
    online = read.online;
    databases = read.databases ?? [];
    plans = Object.fromEntries(Object.entries(read.plans ?? {}).filter((e): e is [string, 'paid'] => e[1] === 'paid'));
  }
  const save = async () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, online, ...(databases.length ? { databases } : {}), ...(Object.keys(plans).length ? { plans } : {}) }, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(tmp, file);
  };
  return {
    all: () => online,
    get: (id) => online.find((o) => o.id === id),
    add: (o) => (online.push(o), save()),
    drop: (id) => ((online = online.filter((o) => o.id !== id)), save()),
    save,
    databases,
    plans,
  };
}
