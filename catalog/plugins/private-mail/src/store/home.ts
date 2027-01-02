// The one project that fetches mail. Every window shares one inbox at helenite.app, and a message is deleted there once it is
// saved, so two projects that both fetch would split it. `~/.helenite/private-mail.json` names the one.
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export interface Project {
  path: string;
  name: string;
  /** Goes along when the folder is moved. Empty: it has none. */
  id: string;
}

/** `none`: no project was chosen yet, so nothing is fetched. */
export type Home = { state: 'none' } | { state: 'here' } | { state: 'other'; name: string; path: string };

const real = (path: string) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

export function projectAt(path: string, configDir: string): Project {
  let id = '';
  try {
    id = readFileSync(join(path, configDir, 'vault-id'), 'utf8').trim();
  } catch {
    // It has none yet.
  }
  return { path: real(path), name: basename(path), id };
}

const fileIn = (userRoot: string) => join(userRoot, 'private-mail.json');

function read(userRoot: string): Project | null {
  try {
    const { path, name, id } = JSON.parse(readFileSync(fileIn(userRoot), 'utf8'));
    return typeof path === 'string' && path ? { path, name: typeof name === 'string' && name ? name : basename(path), id: typeof id === 'string' ? id : '' } : null;
  } catch {
    return null;
  }
}

export function homeOf(userRoot: string, project: Project): Home {
  const home = read(userRoot);
  if (!home) return { state: 'none' };
  // The same id at another path is the project moved, or a copy of it. It is a copy when the first is still there.
  const moved = !!home.id && home.id === project.id && !existsSync(home.path);
  return real(home.path) === project.path || moved ? { state: 'here' } : { state: 'other', name: home.name, path: home.path };
}

export function claimHome(userRoot: string, project: Project): void {
  const file = fileIn(userRoot);
  mkdirSync(dirname(file), { recursive: true });
  const next = `${file}.${process.pid}.tmp`;
  writeFileSync(next, `${JSON.stringify(project, null, 2)}\n`);
  renameSync(next, file);
}
